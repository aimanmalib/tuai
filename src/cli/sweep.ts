/**
 * Sweep of a P2PKH hot wallet: every plain BCH output of one project key goes to one address in a single
 * transaction, through the shared broadcast path (mainnet budget, ledger, run log). Token outputs are never spent.
 *
 * Output contract: in sweep mode the only line written to `out` is the transaction id; every report, warning and
 * error goes to `err`. A dry run writes its report to `out` and sends nothing.
 *
 * Exit codes: 0 done, 1 other error (network, refused broadcast), 2 usage, 3 refused for safety (key and address
 * differ, destination equals source, wrong network, live switch off; see live.ts), 4 nothing to sweep (no plain coins, dust, budget).
 */
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { binToHex, decodeCashAddress } from '@bitauth/libauth';
import { TransactionBuilder, TransactionFeePerByteTooLowError, type SpendableUtxo } from 'cashscript';
import { loadConfig, type NetworkName } from '../config.ts';
import { BudgetExceededError, checkBudget, readLedger } from './budget.ts';
import { broadcast, ledgerPath } from './broadcast.ts';
import { loadKey, makeContext, type Context, type ContextOverrides, type ProjectKey } from './context.ts';
import { LiveRefused } from './live.ts';
import { balanceOf } from './wallet.ts';

/** Smallest output the network relays (protocol dust limit for a P2PKH output). */
export const DUST_SATS = 546n;

/** Networks a sweep may run on, found from the address prefix. The mock network is for tests only. */
const SWEEP_NETWORKS: readonly NetworkName[] = ['mainnet', 'chipnet'];

export const USAGE = [
  'usage: bash scripts/sweep.sh --key <key file> --to <cashaddr> --from <cashaddr> [--dry-run | --cuba]',
  '',
  '  --key       JSON key file of the hot wallet (never printed)',
  '  --from      address of that key; the sweep is refused when it does not match the key',
  '  --to        destination address on the same network',
  '  --dry-run   report what would be sent and send nothing (--cuba is the same flag)',
  '',
  'Sweep mode prints one line, the transaction id. Everything else goes to stderr.',
  'A real sweep needs TUAI_HIDUP=1 (live switch) in the environment; a dry run does not.',
  'Exit codes: 0 done, 1 error, 2 usage, 3 refused for safety, 4 nothing to sweep.',
].join('\n');

export class SweepError extends Error {
  constructor(
    message: string,
    readonly code: 2 | 3 | 4,
  ) {
    super(message);
  }
}

export interface SweepIo {
  out: (line: string) => void;
  err: (line: string) => void;
}

interface Decoded {
  prefix: string;
  type: string;
  payloadHex: string;
}

function decode(flag: string, address: string): Decoded {
  const d = decodeCashAddress(address);
  if (typeof d === 'string') throw new SweepError(`${flag} is not a valid CashAddr: ${address}`, 2);
  return { prefix: d.prefix, type: d.type, payloadHex: binToHex(d.payload) };
}

const isP2pkh = (type: string): boolean => type === 'p2pkh' || type === 'p2pkhWithTokens';
const isP2sh = (type: string): boolean => type === 'p2sh' || type === 'p2shWithTokens';

/** Network from the `--from` prefix; only mainnet and chipnet are accepted. */
export function sweepNetwork(prefix: string, overrides: ContextOverrides = {}): NetworkName {
  const config = overrides.config ?? loadConfig();
  const n = SWEEP_NETWORKS.find((name) => config.networks[name].addressPrefix === prefix);
  if (!n) throw new SweepError(`address prefix ${prefix} is not one of mainnet or chipnet`, 3);
  return n;
}

/** Loads the key and turns every failure into one generic message, so no part of the file can reach a log. */
function loadSweepKey(ctx: Context, path: string): ProjectKey {
  const full = resolve(path);
  if (!full.endsWith('.json')) throw new SweepError(`key file ${path} must be a .json file`, 2);
  try {
    return loadKey(ctx, full);
  } catch (e) {
    if (e instanceof LiveRefused) throw e;
    throw new SweepError(`key file ${path} is unreadable or invalid`, 3);
  }
}

/** Checks (a): the key owns `--from`, `--to` is a different address on the same network. */
export function checkAddresses(key: ProjectKey, from: Decoded, to: Decoded): void {
  if (!isP2pkh(from.type)) throw new SweepError('--from must be a P2PKH address', 3);
  if (decode('key', key.address).payloadHex !== from.payloadHex) throw new SweepError('--from is not the address of the key file; nothing was sent', 3);
  if (to.prefix !== from.prefix) throw new SweepError('--to is on a different network than --from', 3);
  if (!isP2pkh(to.type) && !isP2sh(to.type)) throw new SweepError('--to must be a P2PKH or P2SH address', 3);
  if (to.payloadHex === from.payloadHex) throw new SweepError('--to is the same wallet as --from', 3);
}

function tokenLine(u: SpendableUtxo): string {
  const t = u.token!;
  const nft = t.nft ? ` nft ${t.nft.capability}${t.nft.commitment ? ` commitment ${t.nft.commitment}` : ''}` : '';
  return `token output ${u.txid}:${u.vout} category ${t.category} amount ${t.amount}${nft} (${u.satoshis} sats): not swept`;
}

interface Plan {
  builder: TransactionBuilder;
  amount: bigint;
  bytes: number;
  feeSats: bigint;
}

/** All plain coins in, one output out; the fee is the measured size times the configured rate, with no change output. */
export async function buildSweep(ctx: Context, key: ProjectKey, to: string, plain: readonly SpendableUtxo[]): Promise<Plan> {
  const total = balanceOf(plain);
  const rate = BigInt(ctx.config.fees.satsPerByte);
  const make = (amount: bigint) => new TransactionBuilder({ provider: ctx.provider }).addInputs([...plain], key.signer.unlockP2PKH()).addOutput({ to, amount });
  const dust = (fee: bigint | string) => new SweepError(`${total} sats minus a fee of ${fee} sats is below the dust limit of ${DUST_SATS}; nothing was sent`, 4);
  if (total <= DUST_SATS) throw dust('at least 1');
  // The size does not depend on the output amount, so a first build with the smallest amount measures it.
  let bytes: number;
  try {
    bytes = (await make(DUST_SATS).build()).length / 2;
  } catch (e) {
    if (e instanceof TransactionFeePerByteTooLowError) throw dust(`${rate} per byte`);
    throw e;
  }
  for (let i = 0; i < 3; i++) {
    const feeSats = BigInt(bytes) * rate;
    const amount = total - feeSats;
    if (amount < DUST_SATS) throw dust(feeSats);
    const builder = make(amount);
    const built = (await builder.build()).length / 2;
    if (built === bytes) return { builder, amount, bytes, feeSats };
    bytes = built;
  }
  throw new Error('the transaction size did not settle; nothing was sent');
}

interface Args {
  key: string;
  to: string;
  from: string;
  dryRun: boolean;
}

function parse(argv: readonly string[]): Args | 'help' {
  let values;
  try {
    ({ values } = parseArgs({
      args: [...argv],
      options: {
        key: { type: 'string' },
        to: { type: 'string' },
        from: { type: 'string' },
        'dry-run': { type: 'boolean', default: false },
        cuba: { type: 'boolean', default: false },
        help: { type: 'boolean', default: false },
      },
    }));
  } catch (e) {
    throw new SweepError(`${(e as Error).message}\n${USAGE}`, 2);
  }
  if (values.help) return 'help';
  if (!values.key || !values.to || !values.from) throw new SweepError(`--key, --to and --from are required\n${USAGE}`, 2);
  return { key: values.key, to: values.to, from: values.from, dryRun: values['dry-run'] || values.cuba };
}

/** The whole command. Returns the exit code; never throws. */
export async function sweepMain(argv: readonly string[], io: SweepIo, overrides: ContextOverrides = {}): Promise<number> {
  try {
    const args = parse(argv);
    if (args === 'help') {
      io.out(USAGE);
      return 0;
    }
    const from = decode('--from', args.from);
    const to = decode('--to', args.to);
    const network = sweepNetwork(from.prefix, overrides);
    const ctx = makeContext(network, { ...overrides, run: 'sweep', ...(args.dryRun ? { readOnly: true } : {}) });
    const key = loadSweepKey(ctx, args.key);
    checkAddresses(key, from, to);
    return await run(ctx, key, args, io);
  } catch (e) {
    io.err(`sweep: ${(e as Error).message}`);
    if (e instanceof SweepError) return e.code;
    if (e instanceof LiveRefused) return 3;
    if (e instanceof BudgetExceededError) return 4;
    return 1;
  }
}

async function run(ctx: Context, key: ProjectKey, args: Args, io: SweepIo): Promise<number> {
  const report = args.dryRun ? io.out : io.err;
  const all = await ctx.provider.getUtxos(key.address);
  const plain = all.filter((u) => !u.token);
  const tokens = all.filter((u) => u.token);
  report(`source ${args.from} on ${ctx.network}: ${plain.length} plain output(s), ${balanceOf(plain)} sats`);
  for (const u of tokens) report(tokenLine(u));
  if (plain.length === 0) throw new SweepError('no plain BCH outputs to sweep; nothing was sent', 4);
  const plan = await buildSweep(ctx, key, args.to, plain);
  report(`size ${plan.bytes} bytes, fee ${plan.feeSats} sats at ${ctx.config.fees.satsPerByte} sat/byte, ${plan.amount} sats to ${args.to}`);
  if (ctx.network === 'mainnet') {
    const ledger = readLedger(ledgerPath(ctx));
    const spend = Number(balanceOf(plain));
    const limit = ctx.config.budget.mainnetMaxSats;
    const fits = ledger.total_sats + spend <= limit;
    report(`mainnet budget: ${ledger.total_sats} spent + ${spend} = ${ledger.total_sats + spend} of ${limit} sats (${fits ? 'within' : 'above'} the limit)`);
    if (!args.dryRun) checkBudget(ledger, spend, limit);
  }
  if (args.dryRun) {
    report('dry run: nothing was sent');
    return 0;
  }
  const sent = await broadcast(ctx, plan.builder, { kind: 'sweep', ownInputs: plain, ownLockingBytecode: key.lockingBytecode });
  if (!sent.txid) throw new Error('the broadcast returned no transaction id');
  io.out(sent.txid);
  return 0;
}

/**
 * Sends anything a library prints to stdout to stderr instead, so the transaction id stays the only stdout line.
 * Returns a writer to the real stdout and a function that undoes the change.
 */
export function guardStdout(): { write: (line: string) => void; restore: () => void } {
  const realWrite = process.stdout.write.bind(process.stdout);
  const saved = { write: process.stdout.write, log: console.log, info: console.info, debug: console.debug };
  process.stdout.write = process.stderr.write.bind(process.stderr) as typeof process.stdout.write;
  console.log = console.info = console.debug = (...a: unknown[]) => console.error(...a);
  return {
    write: (line) => void realWrite(`${line}\n`),
    restore: () => {
      process.stdout.write = saved.write;
      console.log = saved.log;
      console.info = saved.info;
      console.debug = saved.debug;
    },
  };
}
