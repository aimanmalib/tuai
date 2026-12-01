# 0017: Sweeping a P2PKH hot wallet

Status: accepted, 1 Dec 2026.

## Context

The project pays fees from P2PKH hot wallets whose keys live in the ignored `state/keys/` folder. When an event ends,
what is left in such a wallet should go back to its owner in one step that a scheduler can run without a person at the
keyboard. The step must not send to the wrong place, must be testable without spending, and must never show the key.

A general wallet SDK has a "send everything" call, but the project already builds transactions with CashScript and
libauth and sends them through one path (`broadcast` in `src/cli/broadcast.ts`) that checks the mainnet budget and
keeps the ledger. A second SDK would add a dependency and a second way to send without that check.

## Decision

- `src/cli/sweep.ts` holds the logic, `scripts/sweep.ts` is a thin entry point and `scripts/sweep.sh` finds Node 22
  (the `node` on PATH when it is new enough, otherwise nvm) so that a scheduler with a minimal PATH can run it.
  Arguments: `--key <file> --to <cashaddr> --from <cashaddr> [--dry-run]`; `--cuba` is accepted as the same flag
  as `--dry-run` for a scheduler that already uses that name.
- The network comes from the `--from` prefix (`bitcoincash` mainnet, `bchtest` chipnet); anything else is refused.
- Before any network call the key is matched to `--from` by the 20-byte hash in the address, so the plain and the
  token-aware form of one address both match. `--to` must be on the same network and must not be the same wallet.
- Every plain BCH output of the key becomes an input; the transaction has one output and no change. The fee is the
  built size times `fees.satsPerByte` from `config/tuai.json`: the first build measures the size and the second uses it.
  Outputs that carry tokens are never spent; they are listed on stderr.
- The transaction goes through `broadcast` with kind `sweep`, so the mainnet budget (`budget.mainnetMaxSats`) is
  checked first and the ledger and the run log (`state/runs/<network>-sweep.json`) are updated after. The limit is not
  raised for sweeps.
- Refusals before anything is sent: an output under the 546 satoshi dust limit, no plain outputs, or a spend above the
  budget.
- In sweep mode stdout holds exactly one line, the transaction id. The entry point moves anything a library prints to
  stdout over to stderr and keeps a writer to the real stdout for that line.
- Any failure while reading the key file becomes one generic message naming only the path, because the JSON parser
  quotes part of the text it could not read.
- Exit codes: 0 done, 1 other error, 2 usage, 3 refused for safety, 4 nothing to sweep.

## Consequences

- Tests run on the CashScript mock network with fixture keys (`tests/sweep.test.ts`); no server is contacted.
- A sweep counts against the same mainnet budget as every other spend. If the ledger is close to the limit the sweep
  is refused, and the limit has to be changed on purpose in config, not in the sweep.
- Undo: revert the commit. The sweep changes no shared state until it is run without `--dry-run`.
