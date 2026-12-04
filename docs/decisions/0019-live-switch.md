# 0019: A dry switch for tests and a live switch for sending

Status: accepted, 4 Dec 2026.

## Context

The repository keeps real hot wallet keys in the ignored `state/keys/` folder and talks to real Electrum servers on
mainnet and chipnet. Before this decision, nothing in the code told a test run apart from a real run:

- `makeContext` (`src/cli/context.ts`) falls back to the repository's own `state/` folder when no `repoRoot` or
  `stateDir` is given, and builds an `ElectrumNetworkProvider` when no provider is given.
- One test in `tests/relay-auto.test.ts` called `main()` with neither. It only stayed off mainnet because the relay
  command checks for chipnet first; the key file was read right after that check. `tests/wallet-network.test.ts` also
  used the real `state/` folder.
- Transactions leave the process in two places: `broadcast()` in `src/cli/broadcast.ts` (sweep, deploy, push,
  claim, root commands, fund, the demo fund) and `demo double-claim` in `src/cli/commands/demo.ts`, which calls
  `sendRawTransaction` itself.
- Many tests use `network: 'mainnet'` with the CashScript `MockNetworkProvider`, so a check on the network name alone
  would break them; the check has to look at the kind of provider.
- A scheduler runs `scripts/sweep.sh` both as a rehearsal (`--cuba`) and as a real sweep. The rehearsal must keep
  working exactly as before, with no new setting.

A single slip in a test, or a small faulty change to the code, could read a real key or send on mainnet.

## Decision

`src/cli/live.ts` holds two switches read from the environment at the moment of use, and the error `LiveRefused`.

- **Dry switch, `TUAI_KERING`.** Any value. `vitest.config.ts` sets it for every test. While it is on:
  `makeContext` refuses a real network (no provider given and the network is not `mock`) and refuses to fall back to
  the real `state/` folder; `loadKey` and `loadRelayKey` (`src/relay/key.ts`) refuse a key path under the real
  `state/` folder before the file is opened; the broadcast checks refuse any real provider.
- **Live switch, `TUAI_HIDUP=1`.** Exactly `1`. Needed by `makeContext` to build a mainnet provider for a command
  that may send, and by `broadcast()` and `demo double-claim` before a transaction goes to any provider that is not
  the mock. Chipnet contexts are built without it (chipnet coins have no value), but chipnet sends still need it.
- **Read-only runs.** `Context.readOnly` is set by `main()` for `status`, `budget`, `watch`, `epoch verify` and
  `link verify` (the constant `READ_ONLY_COMMANDS` in `src/cli/main.ts`) and by the sweep for `--dry-run`/`--cuba`.
  A read-only run may connect to mainnet without the live switch, and the broadcast checks refuse it always, even
  with the switch set. This is a third, cheap layer if a command is listed as read-only by mistake.
- **Exit codes.** `main()` turns `LiveRefused` into exit code 1 with the message; the sweep turns it into exit code
  3, "refused for safety", with the message on stderr and nothing on stdout.
- Messages never include a key path or key material.
- The test in `tests/relay-auto.test.ts` and `tests/wallet-network.test.ts` now pass a temporary `repoRoot` and a
  mock provider. `tests/live-guard.test.ts` covers each check with a fake `ElectrumNetworkProvider` that fails when
  it is constructed.

No new package; the check is two environment reads in the code that already exists.

## Not covered, and why

- The relayer (`src/relay/main.ts`, `src/relay/service.ts`) is its own long running process, chipnet only, and its
  container does not set either switch. It keeps its own chipnet check.
- `scripts/wallet-claim-cashonize.ts` drives a third-party browser wallet, which does the sending.
- `scripts/push-measure.ts`, `scripts/watch-report.ts`, `scripts/chain-report.ts` and `scripts/page-claims.ts` open
  Electrum to read only and send nothing. None of them is run by the test suite.

## Consequences

- A real sweep, and every manual send (for example `scripts/fund-wallet.ts` or a chipnet deploy), now needs
  `TUAI_HIDUP=1` in the environment. Without it the command stops before anything is sent and names the switch.
- `--dry-run` and `--cuba` behave and print exactly as before.
- A test that forgets `repoRoot` or `provider` fails with a `TUAI_KERING` message instead of reaching real keys or
  servers.
- The mainnet budget (`budget.mainnetMaxSats`) and the ledger are unchanged and still checked on every send.
- Undo: revert the commit that added `src/cli/live.ts`. Nothing outside the repository depends on the switches,
  except that a caller which sets `TUAI_HIDUP=1` keeps working after a revert.
