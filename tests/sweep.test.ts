// Hot wallet sweep (src/cli/sweep.ts) on the mock network only: no server is contacted.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { binToHex, decodeCashAddress, encodeCashAddress } from '@bitauth/libauth';
import { randomUtxo, randomToken, randomNFT } from 'cashscript';
import { sha256 } from '../src/bytes.ts';
import { loadConfig } from '../src/config.ts';
import { DUST_SATS, guardStdout, sweepMain } from '../src/cli/sweep.ts';
import { cliFixture, type CliFixture } from './helpers/cli-fixture.ts';

const config = loadConfig();
const LIMIT = config.budget.mainnetMaxSats;
const RATE = BigInt(config.fees.satsPerByte);
/** The regular expression the scheduler uses to find the transaction id in stdout. */
const TXID = /(?<![0-9A-Fa-f])[0-9A-Fa-f]{64}(?![0-9A-Fa-f])/g;
const fixtureSecret = (role: string) => binToHex(sha256(new TextEncoder().encode(`tuai cli test key ${role}`)));

let f: CliFixture;
afterEach(() => f?.cleanup());

/** Same payload, other CashAddr type (for example the plain `q` form of a token-aware `z` address). */
function retype(address: string, type: 'p2pkh' | 'p2pkhWithTokens', prefix?: string): string {
  const d = decodeCashAddress(address);
  if (typeof d === 'string') throw new Error(d);
  const e = encodeCashAddress({ prefix: (prefix ?? d.prefix) as 'bitcoincash', type, payload: d.payload });
  if (typeof e === 'string') throw new Error(e);
  return e.address;
}

function setup(network: 'mainnet' | 'chipnet' = 'mainnet') {
  f = cliFixture({}, network === 'mainnet' ? 'mainnet' : undefined);
  const key = join(f.dir, 'state', 'keys', `payer-${network === 'mainnet' ? 'mainnet' : 'mock'}.json`);
  const source = f.address(network === 'mainnet' ? 'payer-mainnet' : 'payer-mock', network);
  const from = retype(source, 'p2pkh');
  const to = retype(f.address('demo-1', network), 'p2pkh');
  const out: string[] = [];
  const err: string[] = [];
  const sweep = async (...argv: string[]) => {
    out.length = 0;
    err.length = 0;
    return sweepMain(argv, { out: (l) => out.push(l), err: (l) => err.push(l) }, { repoRoot: f.dir, provider: f.provider });
  };
  const fund = (sats: bigint) => f.provider.addUtxo(source, randomUtxo({ satoshis: sats }));
  const utxos = (address: string) => f.provider.getUtxos(address);
  const ledger = () => join(f.dir, 'state', 'belanja.json');
  const runLog = () => join(f.dir, 'state', 'runs', `${network}-sweep.json`);
  return { key, source, from, to, out, err, sweep, fund, utxos, ledger, runLog };
}

describe('hot wallet sweep', () => {
  it('spends every plain output into one output of total minus a fee of size times rate, and prints only the txid', async () => {
    const s = setup();
    s.fund(10_000n);
    s.fund(7_000n);
    const code = await s.sweep('--key', s.key, '--to', s.to, '--from', s.from);
    expect(code).toBe(0);
    expect(s.out).toHaveLength(1);
    expect(s.out.join('\n').match(TXID)).toHaveLength(1);
    const txid = s.out[0]!;
    expect(await s.utxos(s.source)).toHaveLength(0);
    const got = (await s.utxos(s.to)).filter((u) => u.txid === txid);
    expect(got).toHaveLength(1);
    const run = JSON.parse(readFileSync(s.runLog(), 'utf8')) as { txs: Array<{ txid: string; bytes: number; feeSats: number }> };
    const rec = run.txs.find((t) => t.txid === txid)!;
    expect(BigInt(rec.feeSats)).toBe(BigInt(rec.bytes) * RATE);
    expect(got[0]!.satoshis).toBe(17_000n - BigInt(rec.feeSats));
  });

  it('leaves token outputs untouched and reports them on stderr', async () => {
    const s = setup();
    s.fund(20_000n);
    const tokenUtxo = randomUtxo({ satoshis: 1_000n, token: randomToken({ amount: 500n }) });
    const nftUtxo = randomUtxo({ satoshis: 1_000n, token: randomNFT() });
    f.provider.addUtxo(s.source, tokenUtxo);
    f.provider.addUtxo(s.source, nftUtxo);
    expect(await s.sweep('--key', s.key, '--to', s.to, '--from', s.from)).toBe(0);
    const left = await s.utxos(s.source);
    expect(left.map((u) => u.txid).sort()).toEqual([tokenUtxo.txid, nftUtxo.txid].sort());
    const stderr = s.err.join('\n');
    expect(stderr).toContain(`category ${tokenUtxo.token!.category} amount 500`);
    expect(stderr).toContain('not swept');
    expect(s.out).toHaveLength(1);
  });

  it('refuses a --from that is not the address of the key, before any network call', async () => {
    const s = setup();
    s.fund(20_000n);
    const before = await s.utxos(s.source);
    const other = retype(f.address('demo-2', 'mainnet'), 'p2pkh');
    expect(await s.sweep('--key', s.key, '--to', s.to, '--from', other)).toBe(3);
    expect(s.out).toEqual([]);
    expect(await s.utxos(s.source)).toEqual(before);
    expect(existsSync(s.runLog())).toBe(false);
  });

  it('accepts the plain and the token-aware form of the same source address', async () => {
    for (const form of ['p2pkh', 'p2pkhWithTokens'] as const) {
      const s = setup();
      s.fund(20_000n);
      expect(await s.sweep('--key', s.key, '--to', s.to, '--from', retype(s.source, form), '--dry-run')).toBe(0);
      f.cleanup();
    }
  });

  it('refuses a destination that is the source wallet, in either form', async () => {
    const s = setup();
    s.fund(20_000n);
    expect(await s.sweep('--key', s.key, '--to', s.from, '--from', s.from)).toBe(3);
    expect(await s.sweep('--key', s.key, '--to', s.source, '--from', s.from)).toBe(3);
    expect(await s.utxos(s.source)).toHaveLength(1);
  });

  it('refuses a destination on another network and a source prefix that is neither mainnet nor chipnet', async () => {
    const s = setup();
    s.fund(20_000n);
    expect(await s.sweep('--key', s.key, '--to', retype(s.to, 'p2pkh', 'bchtest'), '--from', s.from)).toBe(3);
    expect(await s.sweep('--key', s.key, '--to', s.to, '--from', retype(s.from, 'p2pkh', 'bchreg'))).toBe(3);
    expect(await s.sweep('--key', s.key, '--to', 'not-an-address', '--from', s.from)).toBe(2);
    expect(await s.utxos(s.source)).toHaveLength(1);
  });

  it('dry runs under both flag names report the plan, send nothing and write no state', async () => {
    const s = setup();
    s.fund(20_000n);
    for (const flag of ['--cuba', '--dry-run']) {
      expect(await s.sweep('--key', s.key, '--to', s.to, '--from', s.from, flag)).toBe(0);
      const report = s.out.join('\n');
      expect(report).toContain('1 plain output(s), 20000 sats');
      expect(report).toMatch(/fee \d+ sats/);
      expect(report).toContain(`of ${LIMIT} sats`);
      expect(report).toContain('nothing was sent');
    }
    expect(await s.utxos(s.source)).toHaveLength(1);
    expect(existsSync(s.ledger())).toBe(false);
    expect(existsSync(s.runLog())).toBe(false);
  });

  it('never shows the private key, even for a broken key file that contains it', async () => {
    const s = setup();
    s.fund(20_000n);
    const secret = fixtureSecret('payer-mainnet');
    const runs: Array<() => Promise<number>> = [
      () => s.sweep('--key', s.key, '--to', s.to, '--from', s.from),
      () => s.sweep('--key', s.key, '--to', s.to, '--from', s.from, '--dry-run'),
      () => s.sweep('--key', s.key, '--to', s.from, '--from', s.from),
    ];
    for (const r of runs) {
      await r();
      expect([...s.out, ...s.err].join('\n')).not.toContain(secret);
    }
    // The JSON parser quotes the text around an unexpected token, so these files put a letter right before the key.
    // The plain key alone parses as a number first and is quoted by no parser message, but stays in the list.
    const brokenContents = [
      `{"role": "payer-mainnet", "privateKey": "${secret}" oops`,
      `x${secret}`,
      `{"privateKey": x${secret}}`,
      secret,
      `${secret}}`,
    ];
    const pieces = (text: string) => Array.from({ length: secret.length - 7 }, (_, i) => secret.slice(i, i + 8)).filter((p) => text.includes(p));
    const parserMessages = brokenContents.map((c) => {
      try {
        JSON.parse(c);
        return '';
      } catch (e) {
        return (e as Error).message;
      }
    });
    expect(parserMessages.filter((m) => pieces(m).length > 0).length).toBeGreaterThan(0);
    const broken = f.file('broken.json', '');
    for (const content of brokenContents) {
      writeFileSync(broken, content);
      expect(await s.sweep('--key', broken, '--to', s.to, '--from', s.from)).toBe(3);
      expect(s.err.join('\n')).toContain('is unreadable or invalid');
      expect(pieces([...s.out, ...s.err].join('\n'))).toEqual([]);
    }
  });

  it('refuses with code 4 when there is nothing to sweep or the result would be dust', async () => {
    const s = setup();
    expect(await s.sweep('--key', s.key, '--to', s.to, '--from', s.from)).toBe(4);
    f.provider.addUtxo(s.source, randomUtxo({ satoshis: 1_000n, token: randomToken() }));
    expect(await s.sweep('--key', s.key, '--to', s.to, '--from', s.from)).toBe(4);
    s.fund(DUST_SATS + 10n);
    expect(await s.sweep('--key', s.key, '--to', s.to, '--from', s.from)).toBe(4);
    expect(s.err.join('\n')).toContain('dust');
    expect(s.out).toEqual([]);
    expect(await s.utxos(s.source)).toHaveLength(2);
  });

  it('keeps the mainnet budget: refuses above the limit and records a sweep entry when within it', async () => {
    const s = setup();
    s.fund(20_000n);
    const near = { total_sats: LIMIT - 1_000, entries: [{ txid: 'a'.repeat(64), sats: LIMIT - 1_000, utc: '2026-01-01T00:00:00.000Z', kind: 'test' }] };
    writeFileSync(s.ledger(), JSON.stringify(near));
    expect(await s.sweep('--key', s.key, '--to', s.to, '--from', s.from)).toBe(4);
    expect(s.err.join('\n')).toContain('budget exceeded');
    expect(s.out).toEqual([]);
    expect(await s.utxos(s.source)).toHaveLength(1);
    expect(JSON.parse(readFileSync(s.ledger(), 'utf8'))).toEqual(near);

    writeFileSync(s.ledger(), JSON.stringify({ total_sats: 1_000, entries: [{ ...near.entries[0], sats: 1_000 }] }));
    expect(await s.sweep('--key', s.key, '--to', s.to, '--from', s.from)).toBe(0);
    const after = JSON.parse(readFileSync(s.ledger(), 'utf8')) as { total_sats: number; entries: Array<{ kind: string; txid: string; sats: number }> };
    expect(after.entries.at(-1)).toMatchObject({ kind: 'sweep', txid: s.out[0], sats: 20_000 });
    expect(after.total_sats).toBe(21_000);
  });

  it('sweeps on chipnet without touching the mainnet ledger', async () => {
    const s = setup('chipnet');
    s.fund(20_000n);
    expect(await s.sweep('--key', s.key, '--to', s.to, '--from', s.from)).toBe(0);
    expect(s.out[0]).toMatch(/^[0-9a-f]{64}$/);
    expect(existsSync(s.ledger())).toBe(false);
    expect(existsSync(s.runLog())).toBe(true);
  });

  it('prints usage for --help and refuses missing or unknown arguments with code 2', async () => {
    const s = setup();
    expect(await s.sweep('--help')).toBe(0);
    expect(s.out.join('\n')).toContain('usage:');
    expect(await s.sweep('--key', s.key, '--to', s.to)).toBe(2);
    expect(await s.sweep('--key', s.key, '--to', s.to, '--from', s.from, '--send')).toBe(2);
    expect(await s.sweep('--key', join(f.dir, 'state', 'keys', 'payer-mainnet'), '--to', s.to, '--from', s.from)).toBe(2);
  });

  it('moves library output on stdout to stderr while keeping a writer to the real stdout', () => {
    const outWrite = process.stdout.write;
    const guard = guardStdout();
    try {
      expect(process.stdout.write).not.toBe(outWrite);
      expect(typeof guard.write).toBe('function');
    } finally {
      guard.restore();
    }
    expect(process.stdout.write).toBe(outWrite);
  });
});
