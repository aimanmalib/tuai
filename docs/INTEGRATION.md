# Integrating with FoldingCash

How the pieces FoldingCash runs today map onto Tuai, and what an operator does each epoch. Formats are in
[`SPEC.md`](SPEC.md).

## What FoldingCash runs today

- **Eligibility and amounts:** `GET https://api.folding.cash/v1/GetDistro?startDate&endDate&amount&includeFoldingUserTypes`
  returns, for a period and a token amount, each recipient's address and share. The current distribution script
  queries it with `includeFoldingUserTypes=8` and sends one transaction per period with one output per recipient
  (every such transaction found on mainnet is listed in [`COST.md`](COST.md)).
- **Token supply:** a release contract (`TokenVault_Release` in the sponsor's `smart-contracts` repository) releases
  `FLDCH` over time to a `fund` key.

## What changes

| Today | With Tuai |
|---|---|
| The fund key pays every recipient each period | The fund key sends the period's tokens to the pool vault once |
| One output and 1,000 sat of dust per recipient per period | Two operator transactions per period, whatever the number of recipients |
| A recipient receives tokens whether or not they use them | A recipient claims when they choose, collecting every period since their last claim |
| Amounts are visible only after payment | The root and the hash of its inputs are on chain for the audit window before anyone can claim |

The release contract and the distribution API do not change.

## One-time setup

1. Choose three operator keys held by three people, and set `operators.publicKeys` in `config/tuai.json`.
2. Set `production.activationDelayBlocks` (144, about one day, by default) and the network's `rewardCategory`.
3. From the key that holds the first batch of reward tokens: `tuai deploy --network mainnet`. This creates the state
   NFT, the receipt list head, the reward vault and the pending-root NFT in one transaction, and writes
   `deployments/mainnet/pool.json` with the contract addresses.

## Each epoch

```sh
# 1. Fund: send this period's released tokens to the vault's token address (from pool.json).
#    Any reward-token UTXO at the vault can pay claims (tests/vault-topup.test.ts).

# 2. Build the epoch from the sponsor's own query; the response is cached and hashed into the manifest.
tuai epoch build --source api --start 2026-11-01T00:00:00Z --end 2026-12-01T00:00:00Z --amount <tokens> \
  --previous deployments/mainnet/epoch-<n-1>.json --network mainnet

# 3. Anyone can check it before it is proposed.
tuai epoch verify deployments/mainnet/epoch-<n>.json

# 4. Two of the three operators propose it. The CLI signs with both named operator key files on one machine;
#    splitting the signing across the operators' own machines is not built.
tuai propose --epoch deployments/mainnet/epoch-<n>.json --operators 1,2 --network mainnet

# 5. Publish the epoch file (repository, static site or the API) so recipients and watchers can read it.

# 6. After the delay, anyone activates it. Before that the command exits 3 and prints the blocks left.
tuai activate --network mainnet
```

Recipients then claim with `tuai claim <address> --epoch <file>`, or through any wallet or relayer that builds the
transaction in [`SPEC.md`](SPEC.md) section 5.4.
A relayer can pay for someone else's claim; the contract still sends the tokens to the leaf's own address. The
chipnet demo relayer in `src/relay/` is one such service (ADR [0009](decisions/0009-chipnet-relayer.md)); it is
limited to chipnet, and on mainnet the same transaction would be funded by the claimant's wallet or a relayer
FoldingCash chooses to run.
The same relayer can claim on a schedule for holders who opted in with a threshold:
`tuai relay --optins <file>` claims each listed leaf once `cumulative - claimed` reaches its `minAmount`, and skips
the others without sending anything (ADR [0010](decisions/0010-relayer-auto-claim.md)).

## Optional operator push

For recipients who never claim, the operators can still push. Once the active root has stood for
`production.pushDelayBlocks` blocks (`config/tuai.json`) with no newer proposal, anyone runs `tuai arm`; after that
`tuai push <address> --epoch <file>` pays a leaf whose unclaimed balance is at least `push.minimumUnits`, to the
leaf's own locking bytecode, and updates the same receipt a claim would, so a later claim pays only the rest. Dust
and fee come from BCH the operators left in the vault (`tuai deploy --vault-sats N`). Details and limits: ADR
[0008](decisions/0008-operator-push.md).

## Returning a hot wallet's balance

At the end of a deployment, `scripts/sweep.sh` sends every plain BCH output of a P2PKH hot wallet to one address
through the same budgeted broadcast path; see [`SWEEP.md`](SWEEP.md).

Every command that sends a transaction through a real network, the sweep included, needs `TUAI_HIDUP=1` (the live
switch) in its environment; dry runs and read-only commands do not. The test runner sets `TUAI_KERING` (the dry
switch), which blocks real networks and the real key folder. See ADR [0019](decisions/0019-live-switch.md).

## Watching

`tuai watch --epoch <file> [--fah daily_user_summary.txt] --network <net>` recomputes the root from the stored inputs,
compares it with the pending and active roots on chain, and checks method 0 leaves against the public Folding@home
daily user summary. Method 1 leaves (FoldingCash's own address mapping) are listed as not checkable from public data.
It needs no keys.

`tuai watch --network <net> --deployment deployments/<net>` reads the root and inputs hash from every recorded
propose and activate transaction on chain and compares them with values rebuilt from the committed epoch files;
any difference exits 1 and is named. The chipnet result is in [`reports/watch-chipnet.json`](../reports/watch-chipnet.json).

## Trust that stays with FoldingCash

- The distribution API decides who is eligible and how much they get. Tuai commits to its exact response (the
  inputs hash), so a later change to the API's answer is visible, but it cannot tell whether the answer was right.
- The Folding@home daily files are taken as published.
- Address links made by FoldingCash's mapping (method 1) are taken as given unless the linked address signs a link
  message naming the Folding@home user (`tuai link sign`, or any wallet that signs messages) and the signed link is
  published next to the epoch inputs; `tuai watch --links` then lists the leaf as verified ([`SPEC.md`](SPEC.md)
  section 8).

## Moving an existing distribution

Recipients who were already paid by push need no leaf for past periods: start the cumulative amounts at zero in the
first epoch and include only periods after the switch. To credit past periods, add them as an `allocations` input to
the first epoch; it is hashed into the manifest like any other input.
