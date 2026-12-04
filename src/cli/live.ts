/**
 * Two switches between code and the real network, read from the environment at the moment of use.
 *
 * - `TUAI_KERING` (dry switch, set by the test runner): any value turns off every real network connection and every
 *   read of a key under the project's `state/` folder. Code that would do either stops with `LiveRefused` first.
 * - `TUAI_HIDUP=1` (live switch): needed to connect to mainnet for a command that may send, and to send any
 *   transaction through a real network provider. Read-only commands and `--dry-run` do not need it.
 *
 * Messages never contain a key path or key material.
 */
import { relative, resolve, isAbsolute } from 'node:path';
import { MockNetworkProvider, type NetworkProvider } from 'cashscript';
import { REPO_ROOT, type NetworkName } from '../config.ts';

export class LiveRefused extends Error {
  override name = 'LiveRefused';
}

export const dryOn = (): boolean => Boolean(process.env.TUAI_KERING);
export const liveOn = (): boolean => process.env.TUAI_HIDUP === '1';

const DRY = 'TUAI_KERING is set (dry switch)';
const LIVE = 'TUAI_HIDUP=1 (live switch) is not set';

/** What `makeContext` was given; checked before any provider is built. */
export interface ContextRequest {
  provider?: NetworkProvider;
  repoRoot?: string;
  stateDir?: string;
  readOnly?: boolean;
}

export function assertContextAllowed(network: NetworkName, o: ContextRequest): void {
  if (dryOn()) {
    if (!o.provider && network !== 'mock') throw new LiveRefused(`${DRY}: no connection to ${network} is made`);
    if (!o.repoRoot && !o.stateDir) throw new LiveRefused(`${DRY}: the project state folder is not used`);
  }
  if (network === 'mainnet' && !o.provider && !o.readOnly && !liveOn()) {
    throw new LiveRefused(`mainnet needs TUAI_HIDUP=1 (live switch) for a command that may send; nothing was sent`);
  }
}

const insideDir = (path: string, dir: string): boolean => {
  const rel = relative(dir, path);
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
};

/** Refuses to read a key from the real `state/` folder while the dry switch is on. Runs before the file is touched. */
export function assertKeyReadAllowed(path: string): void {
  if (dryOn() && insideDir(resolve(path), resolve(REPO_ROOT, 'state'))) {
    throw new LiveRefused(`${DRY}: key files in the project state folder are not read`);
  }
}

/** The last check before a transaction leaves the process. The mock network is always allowed, except read-only. */
export function assertMayBroadcast(ctx: { provider: NetworkProvider; readOnly?: boolean }): void {
  if (ctx.readOnly) throw new LiveRefused('this command is read-only; nothing was sent');
  if (ctx.provider instanceof MockNetworkProvider) return;
  if (dryOn()) throw new LiveRefused(`${DRY}: nothing was sent`);
  if (!liveOn()) throw new LiveRefused(`${LIVE}: nothing was sent`);
}
