/**
 * Sweeps every plain BCH output of a P2PKH hot wallet to one address. See docs/SWEEP.md.
 *
 *   bash scripts/sweep.sh --key <key file> --to <cashaddr> --from <cashaddr> [--dry-run]
 *
 * In sweep mode stdout carries one line, the transaction id; everything else goes to stderr.
 */
import { guardStdout, sweepMain } from '../src/cli/sweep.ts';

const stdout = guardStdout();
const code = await sweepMain(process.argv.slice(2), { out: stdout.write, err: (line) => console.error(line) });
// The Electrum connection keeps the process alive, so leave explicitly.
process.exit(code);
