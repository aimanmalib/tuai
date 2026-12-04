# Sweeping a hot wallet

`scripts/sweep.sh` moves every plain BCH output of a P2PKH hot wallet (for example the mainnet payer that funded
the pool) to one address, in one transaction. It is meant for the end of a deployment, when what is left in the hot
wallet goes back to the owner's wallet. The reasons behind its design are in ADR
[0017](decisions/0017-hot-wallet-sweep.md).

## Usage

```sh
bash scripts/sweep.sh --key <key file> --to <cashaddr> --from <cashaddr> [--dry-run | --cuba]
```

| Argument | Meaning |
|---|---|
| `--key` | JSON key file of the hot wallet. Its contents are never printed. |
| `--from` | Address of that key. The sweep is refused when it does not belong to the key. |
| `--to` | Destination address, P2PKH or P2SH, plain or token form, on the same network as `--from`. |
| `--dry-run` | Report what would be sent and send nothing. `--cuba` is the same flag under a second name. |
| `--help` | Print the usage to stdout and exit 0. |

The network comes from the prefix of `--from`: `bitcoincash:` is mainnet, `bchtest:` is chipnet. Any other prefix is
refused. The fee rate (`fees.satsPerByte`), the mainnet spending limit (`budget.mainnetMaxSats`) and the ledger path
(`budget.ledgerPath`) are read from `config/tuai.json`; the command adds no settings of its own.

`scripts/sweep.sh` finds Node 22 or later: the `node` on `PATH` when it is new enough, otherwise `nvm use 22` from
`$NVM_DIR` (or `$HOME/.nvm`), with everything nvm prints sent to stderr. It then runs `scripts/sweep.ts` with the
repository's own `tsx`, so it works from a scheduler with a minimal `PATH` and an older system Node. Run
`npm ci` once in the repository first.

## Exit codes

| Code | Meaning | Anything sent |
|---|---|---|
| 0 | Swept (stdout is the transaction id), or a dry run finished | Only in sweep mode |
| 1 | Other error, such as the network or a refused broadcast | Not confirmed: no transaction id was returned |
| 2 | Usage: a missing or unknown argument, an address that is not valid CashAddr, a key file that is not `.json` | No |
| 3 | Refused for safety: `--from` is not the key's address, `--to` is the same wallet or on another network, an unreadable key file, an unsupported network, a real sweep without `TUAI_HIDUP=1`, or any run with `TUAI_KERING` set and no injected network | No |
| 4 | Nothing to sweep: no plain outputs, the amount after the fee is below the 546 sat dust limit, or the mainnet budget would be exceeded | No |

## Live switch

A real sweep sends money, so it needs one more thing than its arguments: the live switch, `TUAI_HIDUP=1`, in the
environment of the process that runs it.

```sh
TUAI_HIDUP=1 bash scripts/sweep.sh --key <key file> --to <cashaddr> --from <cashaddr>
```

- Without `TUAI_HIDUP=1`, a sweep on mainnet stops with exit code 3 before the key file is read and before any
  server is contacted. stdout stays empty and stderr names `TUAI_HIDUP`. The value must be exactly `1`.
- `--dry-run` and `--cuba` do not need the switch. A dry run opens the wallet read-only, and the broadcast path
  refuses a read-only run even when the switch is set, so a rehearsal can never send.
- `TUAI_KERING` is the dry switch. When it holds any value, no real network is contacted and no key under `state/`
  is read: the command stops with exit code 3 and stderr names `TUAI_KERING`. The test runner sets it for every test,
  so a test or a broken change cannot reach the real keys or the real network. It wins over `TUAI_HIDUP=1`.
- The same switches apply to every command that sends, not only the sweep: the CLI (`deploy`, `fund`, `claim`,
  `push`, `propose`, `activate`, `arm`, the demo commands) and `scripts/fund-wallet.ts`. Commands that only read
  (`status`, `budget`, `watch`, `epoch verify`, `link verify`) run without it. The reasons are in ADR
  [0019](decisions/0019-live-switch.md).

## Dry run

```sh
bash scripts/sweep.sh --key state/keys/payer-mainnet.json \
  --from bitcoincash:<hot wallet address> --to bitcoincash:<owner address> --dry-run
```

A dry run reads the wallet's outputs and prints, to stdout:

- the source address, the number of plain BCH outputs and their total;
- each token output, with its category, amount and NFT capability, marked `not swept`;
- the transaction size, the fee at the configured rate, and the amount that would reach `--to`;
- on mainnet, the budget check: sats already in the ledger plus this sweep, against the limit;
- `dry run: nothing was sent`.

It broadcasts nothing and writes nothing under `state/`: no ledger entry and no run log.

## What the command makes sure of

1. **The right wallet.** The key file is loaded, and the public key hash inside `--from` is compared with the key's
   own. The comparison is on the decoded address, so the plain (`q...`) and token (`z...`) forms of the same address
   both match. A mismatch, a `--from` that is not P2PKH, or a `--to` that is the same wallet stops the command before
   it contacts the network.
2. **A rehearsal first.** `--dry-run` (or `--cuba`) shows the exact transaction it would send and sends nothing.
3. **One transaction, no change.** Every plain BCH output becomes an input, and there is one output to `--to`: the
   total minus the fee. The fee is the size of the signed transaction times `fees.satsPerByte`; the transaction is
   built, measured, and built again until the size holds. Token outputs (CashTokens) are never spent; they are listed
   on stderr and stay in the wallet.
4. **The same spending gate as every other command.** The transaction is sent through the repository's single
   broadcast path. On mainnet that path checks `budget.mainnetMaxSats` against the ledger before sending and records
   the spend afterwards with kind `sweep`; the run log is `state/runs/<network>-sweep.json`. If the sweep would go
   over the limit, it stops with exit code 4. The limit is not raised for a sweep.
5. **A clean stdout.** In sweep mode stdout is exactly one line, the 64 character transaction id. Reports, warnings
   and errors go to stderr, and anything a library would print to stdout is redirected there too.
6. **The key stays private.** No code path prints the key file. A key file that cannot be read or parsed gives one
   generic message, `key file <path> is unreadable or invalid`, because the JSON parser can quote part of the file in
   its own error. Other errors print their message only, without a stack trace.

The tests in `tests/sweep.test.ts` cover each of these against a fake network, with fixture keys only.

## Scheduler template

A scheduler that runs the sweep without a person present uses this exact shape. Before running, it replaces three
tokens in each argument: `{kunci}` with the path of the key file, `{ke}` with the owner's CashAddr, and `{alamat}`
with the hot wallet's address in plain (`q...`) form.

```json
{
  "argv": ["bash", "scripts/sweep.sh", "--key", "{kunci}", "--to", "{ke}", "--from", "{alamat}"],
  "cwd": "<repository root>",
  "timeout_seconds": 180
}
```

- `cwd` is the repository root, so `scripts/sweep.sh`, `config/tuai.json` and `state/` resolve.
- A timeout of 180 seconds is enough: the command makes one request for the wallet's outputs and one broadcast.
- Success is exit code 0 with stdout holding exactly one 64 character hex string, the transaction id. Any other
  exit code means nothing was confirmed as sent; read stderr for the reason.
- The scheduler adds `TUAI_HIDUP=1` to the environment of a real sweep only. Without it the sweep is refused with
  exit code 3 and nothing is sent.
- The template has no `--cuba`. To rehearse, run the same argv by hand with `--cuba` (or `--dry-run`) appended.
  A dry run prints its report on stdout, which can include the transaction ids of token outputs, so its stdout is
  not a sweep result.
- The environment can be a scheduler's: `PATH=/usr/bin:/bin` and an older system Node work, as long as nvm with
  Node 22 is installed for the same user.
