// The dry switch (TUAI_KERING, set for every test by vitest.config.ts) and the live switch (TUAI_HIDUP=1) in
// src/cli/live.ts. The real Electrum provider is replaced by a constructor that counts and throws, so a test that
// reaches the network fails loudly instead of connecting.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MockNetworkProvider, type NetworkProvider, type TransactionBuilder } from 'cashscript';
import { REPO_ROOT } from '../src/config.ts';
import { broadcast } from '../src/cli/broadcast.ts';
import { demoDoubleClaim } from '../src/cli/commands/demo.ts';
import { loadKey, makeContext } from '../src/cli/context.ts';
import { LiveRefused } from '../src/cli/live.ts';
import { main } from '../src/cli/main.ts';
import { sweepMain } from '../src/cli/sweep.ts';
import { loadRelayKey } from '../src/relay/key.ts';
import { cliFixture, type CliFixture } from './helpers/cli-fixture.ts';

const electrum = vi.hoisted(() => ({ built: 0 }));

vi.mock('cashscript', async (importOriginal) => {
  const real = await importOriginal<typeof import('cashscript')>();
  class ElectrumNetworkProvider {
    constructor() {
      electrum.built++;
      throw new Error('network touched');
    }
  }
  return { ...real, ElectrumNetworkProvider };
});

// The double claim command reaches its send line with a stub plan; the pool and epoch are not needed for the switch.
vi.mock('../src/cli/commands/claim.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/cli/commands/claim.ts')>()),
  prepareClaim: async () => ({ entry: { index: 0 }, epoch: 1, plan: {}, funding: [], payer: { lockingBytecode: new Uint8Array(25) } }),
}));
vi.mock('../src/tx/claim.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/tx/claim.ts')>()),
  assembleClaim: () => stubBuilder(true),
}));

function stubBuilder(localRefusal = false): TransactionBuilder {
  return {
    inputs: [],
    outputs: [],
    build: async () => '00',
    debug: () => {
      if (localRefusal) throw new Error('refused by the local VM');
    },
  } as unknown as TransactionBuilder;
}

/** A provider that is not the mock network: anything it is asked to send is counted, never sent. */
function spyProvider(): NetworkProvider & { sent: string[] } {
  const sent: string[] = [];
  return { sent, sendRawTransaction: async (hex: string) => (sent.push(hex), 'ab'.repeat(32)) } as unknown as NetworkProvider & { sent: string[] };
}

const OPTS = { kind: 'test', ownInputs: [], ownLockingBytecode: new Uint8Array(25) };
const setEnv = (dry: string, live: string) => {
  vi.stubEnv('TUAI_KERING', dry);
  vi.stubEnv('TUAI_HIDUP', live);
};

let dir: string;
let f: CliFixture | undefined;
beforeEach(() => {
  electrum.built = 0;
  dir = mkdtempSync(join(tmpdir(), 'tuai-live-'));
});
afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
  f?.cleanup();
  f = undefined;
});

describe('dry switch (TUAI_KERING)', () => {
  it('is set for every test process by the test configuration', () => {
    expect(process.env.TUAI_KERING).toBe('1');
  });

  it('refuses a real network before any provider is built', () => {
    vi.stubEnv('TUAI_HIDUP', '1');
    for (const network of ['chipnet', 'mainnet'] as const) {
      expect(() => makeContext(network, { repoRoot: dir })).toThrow(LiveRefused);
      expect(() => makeContext(network, { repoRoot: dir })).toThrow(/TUAI_KERING/);
    }
    expect(electrum.built).toBe(0);
  });

  it('refuses the project state folder when no folder is given, even on the mock network', () => {
    expect(() => makeContext('mock')).toThrow(/TUAI_KERING/);
    expect(() => makeContext('mock', { repoRoot: dir })).not.toThrow();
    expect(() => makeContext('mock', { stateDir: join(dir, 'state') })).not.toThrow();
  });

  it('refuses a key under the project state folder before the file system is asked', () => {
    const absent = resolve(REPO_ROOT, 'state', 'keys', 'live-guard-test-absent.json');
    const ctx = makeContext('mock', { repoRoot: dir });
    expect(() => loadKey(ctx, absent)).toThrow(/TUAI_KERING/);
    expect(() => loadRelayKey(absent)).toThrow(/TUAI_KERING/);
    // Without the switch the same calls reach the file system and find nothing.
    vi.stubEnv('TUAI_KERING', '');
    expect(() => loadKey(ctx, absent)).toThrow(/no key file/);
    expect(() => loadRelayKey(absent)).toThrow(/does not exist/);
  });

  it('still reads fixture keys from a temporary folder', () => {
    f = cliFixture();
    expect(f.address('demo-1')).toMatch(/^bchtest:/);
  });
});

describe('live switch (TUAI_HIDUP)', () => {
  it('refuses mainnet without the switch before a provider is built', () => {
    setEnv('', '');
    expect(() => makeContext('mainnet', { repoRoot: dir })).toThrow(/TUAI_HIDUP=1/);
    expect(electrum.built).toBe(0);
    vi.stubEnv('TUAI_HIDUP', '1');
    expect(() => makeContext('mainnet', { repoRoot: dir })).toThrow(/network touched/);
    expect(electrum.built).toBe(1);
  });

  it('lets a broadcast through a real provider happen only with the switch on and the dry switch off', async () => {
    const provider = spyProvider();
    const ctx = makeContext('chipnet', { repoRoot: dir, provider });
    setEnv('', '');
    await expect(broadcast(ctx, stubBuilder(), OPTS)).rejects.toThrow(/TUAI_HIDUP=1/);
    setEnv('1', '1');
    await expect(broadcast(ctx, stubBuilder(), OPTS)).rejects.toThrow(/TUAI_KERING/);
    expect(provider.sent).toHaveLength(0);
    setEnv('', '1');
    const tx = await broadcast(ctx, stubBuilder(), OPTS);
    expect(tx.txid).toBe('ab'.repeat(32));
    expect(provider.sent).toEqual(['00']);
  });

  it('never broadcasts from a read-only context, even with the switch on or on the mock network', async () => {
    setEnv('', '1');
    const provider = spyProvider();
    const ctx = makeContext('chipnet', { repoRoot: dir, provider, readOnly: true });
    await expect(broadcast(ctx, stubBuilder(), OPTS)).rejects.toThrow(/read-only/);
    expect(provider.sent).toHaveLength(0);
    const mock = makeContext('mock', { repoRoot: dir, readOnly: true, provider: new MockNetworkProvider() });
    await expect(broadcast(mock, stubBuilder(), OPTS)).rejects.toThrow(/read-only/);
  });

  it('guards the double claim send, which does not go through broadcast', async () => {
    setEnv('', '');
    const provider = spyProvider();
    const ctx = makeContext('chipnet', { repoRoot: dir, provider });
    const args = { positional: ['demo', 'double-claim', 'bchtest:x'], flags: {} };
    await expect(demoDoubleClaim(ctx, args as never)).rejects.toThrow(/TUAI_HIDUP=1/);
    expect(provider.sent).toHaveLength(0);
  });

  it('marks only reading commands read-only in the CLI', async () => {
    setEnv('', '');
    const lines: string[] = [];
    const run = (...argv: string[]) => main(argv, { repoRoot: dir, out: (l) => lines.push(l) });
    expect(await run('claim', 'bitcoincash:x', '--network', 'mainnet')).toBe(1);
    expect(lines.join('\n')).toMatch(/TUAI_HIDUP=1/);
    expect(electrum.built).toBe(0);
    lines.length = 0;
    expect(await run('status', '--network', 'mainnet')).toBe(1);
    expect(lines.join('\n')).toMatch(/network touched/);
    expect(electrum.built).toBe(1);
  });
});

describe('sweep and the switches', () => {
  function sweeper() {
    f = cliFixture({}, 'mainnet');
    const from = f.address('payer-mainnet', 'mainnet');
    const to = f.address('demo-1', 'mainnet');
    const argv = ['--key', join(f.dir, 'state', 'keys', 'payer-mainnet.json'), '--from', from, '--to', to];
    const out: string[] = [];
    const err: string[] = [];
    const sweep = async (extra: string[], provider?: NetworkProvider) => {
      out.length = 0;
      err.length = 0;
      const io = { out: (l: string) => out.push(l), err: (l: string) => err.push(l) };
      return sweepMain([...argv, ...extra], io, { repoRoot: f!.dir, ...(provider ? { provider } : {}) });
    };
    return { from, out, err, sweep };
  }

  it('refuses a real mainnet sweep without the live switch with code 3 and an empty stdout', async () => {
    setEnv('', '');
    const s = sweeper();
    expect(await s.sweep([])).toBe(3);
    expect(s.out).toEqual([]);
    expect(s.err.join('\n')).toMatch(/TUAI_HIDUP=1/);
    expect(electrum.built).toBe(0);
  });

  it('lets a dry run pass the live switch unchanged, and refuses it only under the dry switch', async () => {
    setEnv('', '');
    const s = sweeper();
    for (const flag of ['--cuba', '--dry-run']) {
      expect(await s.sweep([flag])).toBe(1);
      expect(s.err.join('\n')).toMatch(/network touched/);
    }
    expect(electrum.built).toBe(2);
    vi.stubEnv('TUAI_KERING', '1');
    expect(await s.sweep(['--cuba'])).toBe(3);
    expect(s.err.join('\n')).toMatch(/TUAI_KERING/);
    expect(s.out).toEqual([]);
    expect(electrum.built).toBe(2);
  });

  it('runs a dry run on an injected mainnet mock exactly as before', async () => {
    const s = sweeper();
    f!.provider.addUtxo(s.from, { txid: 'cd'.repeat(32), vout: 0, satoshis: 10_000n });
    expect(await s.sweep(['--cuba'], f!.provider)).toBe(0);
    expect(s.out.at(-1)).toBe('dry run: nothing was sent');
  });
});
