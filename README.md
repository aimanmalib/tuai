<p align="center"><img src="brand/logo.svg" width="112" height="112" alt="Tuai logo: a rice stalk"></p>

<h1 align="center">Tuai</h1>

<p align="center"><a href="https://github.com/aimanmalib/tuai/actions/workflows/test.yml"><img src="https://github.com/aimanmalib/tuai/actions/workflows/test.yml/badge.svg" alt="Tuai tests"></a> <a href="LICENSE"><img src="https://img.shields.io/badge/licence-MIT-173f39" alt="Licence: MIT"></a> <a href="https://tuai.sasateguh.com"><img src="https://img.shields.io/badge/claim%20page-chipnet-173f39" alt="Claim page on chipnet"></a> <a href="https://tuai.sasateguh.com/#/activity/mainnet"><img src="https://img.shields.io/badge/mainnet-test%20token%20run-173f39" alt="Mainnet run with a test token"></a></p>

<p align="center"><b>Pull-based reward claims for FoldingCash: the operator publishes one root, and each folder claims their own FLDCH.</b> · <i>Tuntutan ganjaran secara tarik untuk FoldingCash: operator menerbitkan satu akar, dan setiap folder menuntut FLDCH sendiri.</i><br>
<a href="https://youtu.be/pfKu-JKrlPU"><b>&#9654;&#xFE0E; demo video, 68 s</b></a> · <a href="https://tuai.sasateguh.com"><b>live demo</b></a> · <a href="https://tuai.sasateguh.com/deck/tuai-blaze-2026.pdf">slides</a> · <a href="#reviewer-guide"><b>Judging? Start here</b></a> · <a href="#run-it">Run it</a> · <a href="#tests">Tests</a> · <a href="#known-limits">Limits</a> · <a href="README.ms.md">Bahasa Melayu</a><br>
Built in Malaysia by <a href="https://aimanmalib.com">Aiman Malib</a> · <a href="https://sasateguh.com">Sasa Teguh</a></p>

Entry for **BCH BLAZE 2026**, bounty "Trust-minimized, pull-based reward claims for FoldingCash".

Prize and EMBER2026 vote address of this entry: `bitcoincash:zzt32y8sj747d3404k942z38wpfq9e4nagteq6h7yk`.

New project, first commit after the 14 November start: the first commit of this repository is <https://github.com/aimanmalib/tuai/commit/d99169c7796262077826e106bf1e017ea30b005a> (17 November 2026, 11:36 UTC).

![The claim page: push next to pull with the cost of each, the Try a demo address button and the live numbers read from chipnet](docs/img/home.png)

## Links

- Claim page (chipnet): <https://tuai.sasateguh.com>
- Every chipnet transaction, with explorer links: <https://tuai.sasateguh.com/#/activity>
- Mainnet: an epoch built from the sponsor's real distributions and a claim signed by Cashonize: <https://tuai.sasateguh.com/#/activity/mainnet>
- Narrated demo on YouTube: https://youtu.be/pfKu-JKrlPU
- Demo video (68 s, silent): [`docs/video/tuai-demo.mp4`](docs/video/tuai-demo.mp4), also played on the claim page: <https://tuai.sasateguh.com/#demo-video>
- Proof endpoint: <https://tuai.sasateguh.com/epochs/chipnet/index.json>
- Slides: <https://tuai.sasateguh.com/deck/tuai-blaze-2026.pdf>, also [`docs/deck.pdf`](docs/deck.pdf) (8 pages)
- Chipnet and mainnet record with every txid: [`docs/MEASURED.md`](docs/MEASURED.md)
- Screenshots of the live site: [`docs/MEASURED.md`](docs/MEASURED.md#screenshots) ([`docs/img/`](docs/img/))
- Format and transaction specification: [`docs/SPEC.md`](docs/SPEC.md)
- Cost comparison with the current push model: [`docs/COST.md`](docs/COST.md)
- Proof depth and VM limits: [`docs/DEPTH.md`](docs/DEPTH.md)
- Integration guide for FoldingCash: [`docs/INTEGRATION.md`](docs/INTEGRATION.md)
- Decisions and rejected alternatives: [`docs/decisions/`](docs/decisions/)

## Reviewer guide

A five-minute path through the working system, on chipnet and then mainnet:

1. Open <https://tuai.sasateguh.com>. The top of the page says in one sentence what Tuai does and draws push next to
   pull with the cost of each. Below it, a strip of live numbers the page reads itself from the published files, a
   chipnet Electrum server and the relayer (leaves in the active epoch, recorded claims, sat held by the pool, cost per
   claim, refused repeat claims, the latest block), refreshed without a button; then a card for the mainnet run and the
   demo video.
2. Open <https://tuai.sasateguh.com/#/activity>. Every transaction of the chipnet runs is listed in order (deploy,
   propose, the early activations the node refused, activate, claims, the refused double claim, epoch 2, push), each
   with its size, fee and an explorer link; refused ones show the node's message instead of a link. The page also
   asks an Electrum server itself for each transaction and shows "Confirmed on chain, block N" with the server it
   asked, so the list does not depend on an explorer.
3. Open <https://tuai.sasateguh.com> and press **Try a demo address**, which picks a leaf that still has tokens
   to claim (or paste any address from
   [`deployments/chipnet/epoch-2.json`](deployments/chipnet/epoch-2.json)). The page finds the leaf, rebuilds the
   Merkle root in the browser and compares it with the root the pool holds on chain, then shows the cumulative,
   claimed and claimable amounts from the vault receipt.
4. Press **Claim now**. A chipnet relayer pays the fee and dust; the contract still pays the tokens only to the
   leaf's address. The page shows the txid with an explorer link, and the claim then appears on the activity page.
   The first claim made this way, checked on chain, is
   `2b6a7acc0963b14c0a227014eca58bf0c9b931dd9c26f90d6ce808111d582a9f`
   ([`docs/MEASURED.md`](docs/MEASURED.md#chipnet-claims-from-the-page)).
5. Press **Try to claim again** on the same leaf. The second claim is refused by the contract and by the node, and
   the page shows both messages.
6. Open <https://tuai.sasateguh.com/#/activity/mainnet>. The same contracts run on mainnet with the project's own
   test token (no value, not FLDCH). Epoch 2 there is built from the sponsor's real distributions: 370 leaves, 68 of
   them legacy BTC recipients paid at the same key on BCH. Two operators proposed it in
   `4016ddabe26701b86d83ba7c5ccf1f83b2eaf72215edb5bf742ac623487a138c` (block 978332) and it was activated after the
   delay in `7aa982ba5c293ce3ded35c5c7d4a45359492a96586ae378d953421198f720064` (block 978374)
   ([`docs/MEASURED.md`](docs/MEASURED.md#real-distribution-epoch-mainnet)). Cashonize, paired with the live page
   over WizardConnect, then claimed its own leaf: `943d2b0514ae56e0b134fa4a520eaefe6e075e64b552a9c3e3e8a8e3a554af91`
   (block 978377, 1952 bytes); the wallet paid its own fee
   ([`docs/MEASURED.md`](docs/MEASURED.md#claim-from-a-third-party-wallet-mainnet)). Before that, epoch 1 ran with
   four claims by project demo keys, the first `120d69a5ce74746713ee0db362383eddfca2d7c4a290786cabbdfd30828ede32` in
   block 978066 ([`docs/MEASURED.md`](docs/MEASURED.md#mainnet-claim-with-a-test-token)). Mainnet links go to two
   explorers.
7. In a clone: `npm ci && npm test` (offline), then
   `npx tsx bin/tuai.ts epoch verify deployments/chipnet/epoch-2.json` to rebuild the published root from its inputs.

When the relayer is empty, busy or switched off, the page says so and shows the CLI command instead of the button.

| Claim now on the live page (WebKit, iPhone 13) | Activity page with the on-chain check |
|---|---|
| ![Claim now on the claim page, with the claim transaction](docs/img/claim-now.png) | ![Activity page entry for the deploy transaction with the on-chain check](docs/img/activity-chain-check.png) |

Captions with the transaction shown and the capture time are in
[`docs/MEASURED.md`](docs/MEASURED.md#screenshots).

## What it is

FoldingCash pays `FLDCH` tokens to Folding@home contributors by sending one output per recipient every period. Tuai
replaces that push with a pull: two of three operators publish one Merkle root of cumulative rewards on Bitcoin Cash,
the root becomes claimable only after an audit window, and each contributor claims their own share with a proof that a
CashScript contract checks, paying the tokens only to the address in their leaf.

```mermaid
flowchart LR
  API["FoldingCash GetDistro<br/>(cached, hashed)"] --> B["tuai epoch build<br/>leaves, root, inputsHash"]
  B --> F["epoch-n.json<br/>(published)"]
  B --> P["propose<br/>2 of 3 operators"]
  P --> G["RootGate<br/>pending root"]
  G -- "after delay blocks,<br/>anyone" --> A["activate"]
  A --> S["ClaimPool<br/>active root"]
  F --> C["claim<br/>proof + receipt"]
  S --> C
  V["PoolVault<br/>reward tokens, receipts"] --> C
  C --> R["recipient's own address"]
  F --> W["tuai watch<br/>recompute, compare"]
```

## Design in one screen

- **Leaf:** `sha256(0x00 || method(1) || uint64le(cumulative) || lockingBytecode)`; inner node:
  `sha256(0x01 || left || right)`. The prefixes keep leaves and nodes in separate domains.
- **Root gate:** a new root needs 2 of 3 operator signatures and becomes claimable only after a relative block
  timelock. Anyone can activate it after the delay.
- **Claim pool:** pays `cumulative - alreadyClaimed` to the locking bytecode in the leaf, so whoever submits a claim
  cannot redirect the payment. Receipts stay inside the contract as a sorted linked list.
- **Operator push:** once a root has been active for `pushDelay` blocks with no newer proposal, anyone may arm
  pushes; then a push pays a balance of at least `pushMinimum` to the leaf's locking bytecode, using the same
  receipts as claims, with dust and fee taken from BCH the operator left in the vault (ADR
  [0008](docs/decisions/0008-operator-push.md)).
- **Inputs hash:** each root is committed on chain together with the hash of its input manifest, so anyone can
  recompute it from the published files.
- **Contracts:** [`ClaimPool.cash`](contracts/ClaimPool.cash) checks claims,
  [`PoolVault.cash`](contracts/PoolVault.cash) holds reward tokens and receipts,
  [`RootGate.cash`](contracts/RootGate.cash) holds the pending root and enforces 2 of 3 and the delay.

Full format and transaction reference: [`docs/SPEC.md`](docs/SPEC.md). Decisions and rejected alternatives:
[`docs/decisions/`](docs/decisions/).

## Bounty requirements

Chipnet transactions below are from the demonstration recorded in [`docs/MEASURED.md`](docs/MEASURED.md#chipnet)
(300 leaves, depth 9, two epochs), and from a third epoch built from the sponsor's real distributions (370 leaves,
[Real distribution epoch](docs/MEASURED.md#real-distribution-epoch-chipnet)). Explorer links are in that table.

| Requirement | Where | Tests | Chipnet evidence |
|---|---|---|---|
| Merkle root of (address, cumulative earned) published each epoch | [`src/epoch/`](src/epoch/), [`src/merkle/`](src/merkle/), [`RootGate.propose`](contracts/RootGate.cash) | `tests/merkle.test.ts`, `tests/cumulative.test.ts`, `tests/epoch-watch.test.ts` | epoch 1 proposed `72b5fbf76e2a5dfb14932ffe69db28e034cde7724cfac08cea7078217b7efa48`, epoch 2 proposed `9bbc758dd43b721a9526e251acd7eb19fc8c2fab8bd7f146acbcfddd94fb2c34`, epoch 3 (real distributions, 68 legacy BTC leaves) proposed `abbc9a133c387990b9403591200528d0db445a5aed18a3a9a879954467784fe1` and activated `5068fd149578789262fe14f82b8a7875577dd9d0a930fafecd91c23ccb6811b5` |
| Pool contract holds the tokens and verifies a proof on every claim; funds do not expire | [`ClaimPool.claim`](contracts/ClaimPool.cash), [`PoolVault`](contracts/PoolVault.cash), [`src/tx/claim.ts`](src/tx/claim.ts) | `tests/claim-pool.test.ts`, `tests/vault-topup.test.ts` | deploy `6356165de951e6a7e4765151250eec97d853a368da5d11106865307a9ef40cec`; first claims `bdb7b8f1e6e03691dc379c8c8fa5834425a75d2580df6a2d5f9a5eca071d6ca4` (leaf 0), `aded1114eb0c2cfb9ad61cc6258fd379bb16b23df1544c4fa65f78ffe5c1cd2f` (leaf 150), `e7b5780761a0c254d4db380051d2c616d31c3f560dee796955479a936c73038f` (leaf 299) |
| No double claims (receipt with the claimed amount) | receipt list in [`ClaimPool.claim`](contracts/ClaimPool.cash), ADR [0002](docs/decisions/0002-claim-pool-and-receipts.md) | `tests/claim-pool.test.ts` ("rejects a second claim of the same amount", "rejects a burned receipt") | second first claim for leaf 0 refused by the network (`mandatory-script-verify-flag-failed`), row 20 of the table; top-up claims paid only the difference: `3b891a54a58dab33e147e6cb723241d2b8385f161d7fc18a7ef12cd27fed3c36` |
| Timelock on root updates (audit window) | [`RootGate.activate`](contracts/RootGate.cash), ADR [0003](docs/decisions/0003-root-gate.md) | `tests/root-gate.test.ts`, `tests/sequence-time.test.ts` | seven early activations refused with `non-BIP68-final` (rows 6 to 13); accepted `5003786414a7babd59114603a497f9435c6b75989da9a8f183def325df7cd35a` and `d3217738961f951e97890fdf0782b5091a28bc38f247b820b80ab6af63bf93a3` |
| No claim threshold; the claimant pays dust and fee | [`src/tx/claim.ts`](src/tx/claim.ts), `payment > 0` in [`ClaimPool.claim`](contracts/ClaimPool.cash) | `tests/claim-pool.test.ts` | fees and dust came from each claim's own funding input (the project payer key or a demo key), not from the pool; leaf 0's top-up was funded by leaf 150's key and still paid leaf 0 |
| Reference transaction-building code, chipnet demo of several hundred leaves, cost comparison with push | [`src/tx/`](src/tx/), [`bin/tuai.ts`](bin/tuai.ts), [`docs/MEASURED.md`](docs/MEASURED.md), [`docs/COST.md`](docs/COST.md) | `tests/cli-e2e.test.ts`, `tests/cost.test.ts`, `tests/chipnet-record.test.ts` | every attempt with its full txid in [`docs/MEASURED.md`](docs/MEASURED.md#chipnet) |

### Optional and stretch items

Every optional and stretch item on the bounty page, built or not:

| Item | Status | Where | Evidence |
|---|---|---|---|
| Proof-serving endpoint (optional) | built | static files under `/epochs/<network>/` from [`scripts/web-epochs.ts`](scripts/web-epochs.ts), see [Proof endpoint](#proof-endpoint) | `curl -s https://tuai.sasateguh.com/epochs/chipnet/epoch-2.json`; `tests/web-epochs.test.ts` |
| Simple claim UI or CLI (optional) | built, both | [`web/`](web/) (English and Malay), [`bin/tuai.ts`](bin/tuai.ts) | <https://tuai.sasateguh.com>; `e2e/`; `tests/cli-e2e.test.ts` |
| Relayer that submits claims, paying only the user's address (optional) | built on chipnet, triggered by the user | [`src/relay/`](src/relay/), ADR [0009](docs/decisions/0009-chipnet-relayer.md) | page claim `2b6a7acc0963b14c0a227014eca58bf0c9b931dd9c26f90d6ce808111d582a9f`; `tests/relay.test.ts`, `tests/relay-http.test.ts`, `e2e/relay.spec.ts` |
| Claim with the user's own wallet (usability) | built on chipnet and mainnet; claims signed by Cashonize v0.15.2 from the live page, chipnet txid `96bfbbc12ad9f9df4c027292531965702b378f6d1509e0d6b9df233d150c5eff`, mainnet txid `943d2b0514ae56e0b134fa4a520eaefe6e075e64b552a9c3e3e8a8e3a554af91` (`docs/MEASURED.md`); closing the wallet is noticed by the page, 30.3 s measured live | [`src/relay/prepare.ts`](src/relay/prepare.ts) (unsigned claim from the wallet's coins), [`web/src/wallet-check.ts`](web/src/wallet-check.ts) (the page checks every input and output), [`web/src/wizardconnect.ts`](web/src/wizardconnect.ts), [`web/src/wallet-scan.ts`](web/src/wallet-scan.ts) (searches receive and change addresses with a gap limit), ADR [0012](docs/decisions/0012-wallet-claims.md) | `tests/wallet-claim.test.ts` (fake wallet signs, VM accepts; the sign request survives the JSON trip; wrong key, redirected payment, skimmed change and foreign input refused), `tests/wallet-scan.test.ts` (coins on the 25th receive address and on the change path found; no text asks for money) |
| Auto-claim when a balance crosses a threshold the user chose (optional) | built on chipnet, one pass per run of `tuai relay --optins <file>` | [`src/relay/service.ts`](src/relay/service.ts) `autoClaim`, [`src/relay/optins.ts`](src/relay/optins.ts), ADR [0010](docs/decisions/0010-relayer-auto-claim.md) | auto-claim `4997b741bac51ce4dae947276b1d7820638d986b8213725f95361b11d834d788`, two leaves skipped below their thresholds ([`docs/MEASURED.md`](docs/MEASURED.md#chipnet-auto-claims-by-threshold)); `tests/relay-auto.test.ts` |
| Cumulative-only roots (stretch) | built | [`src/epoch/`](src/epoch/), `alreadyClaimed` in the receipt | top-up claim `3b891a54a58dab33e147e6cb723241d2b8385f161d7fc18a7ef12cd27fed3c36` paid only the epoch 2 difference |
| Watcher with input snapshot hash published with the root (stretch) | built | inputs hash in the state NFT, [`src/watch/`](src/watch/), [Watcher](#watcher) | [`reports/watch-chipnet.json`](reports/watch-chipnet.json), [`docs/MEASURED.md`](docs/MEASURED.md#watcher) |
| Independently verifiable links for compatibility users (stretch) | built, off chain | [`src/link/`](src/link/), `tuai link sign`/`tuai link verify`, `tuai watch --links`, [SPEC section 8](docs/SPEC.md#8-signed-compatibility-links), ADR [0011](docs/decisions/0011-signed-compatibility-links.md) | `tests/link.test.ts` (wallet signed message vector; other address, other name, tampered signature and other domain refused) |
| Operator push path after a long timelock, with a minimum (stretch) | built | `RootGate.arm`, push branch of [`ClaimPool.claim`](contracts/ClaimPool.cash), [`src/tx/push.ts`](src/tx/push.ts), ADR [0008](docs/decisions/0008-operator-push.md) | on the 300-leaf tree (`tuai --run push-tree`): arm `1cd76219725bcce8c195285de642a2da149ea73b8161d8ce4c537ee8c4862931`, push to leaf 150 `b956eef69882b31323dac9b4f8181e38eadcb4015f9a8cfff44ec8ef53429c65` paid from the vault's BCH, a push below the minimum refused ([`docs/MEASURED.md`](docs/MEASURED.md#chipnet-operator-push-on-the-300-leaf-pool)); first on a five-leaf pool (`tuai --run push`): arm `a7087d2fd81c54eb5136b7de3836b2b67ba4efadc2b67d35b9d1de00d023dd32`, push `5fc63b2474f735cecd558e43b017c52d43a7120dd2b13f47fd5ed1c6481f42e0` paid from the vault's BCH; an early arm and a push below the minimum refused ([`docs/MEASURED.md`](docs/MEASURED.md#chipnet-operator-push)) |
| Merkle depth and VM limit analysis (stretch) | built | [`docs/DEPTH.md`](docs/DEPTH.md), `npm run claim-sizes` | claim size per depth and the depth at which each VM limit binds |

The 300-leaf chipnet pool of the claim demonstration runs the version 1 contracts, deployed before the push path;
the push path ran on two later chipnet pools, one of five leaves and one with the same 300-leaf tree.

## Open questions answered

- **Epoch cadence.** Monthly, matching the sponsor's live distributions (one per month in
  [`docs/COST.md`](docs/COST.md)). The operator cost per epoch does not depend on the number of recipients, so a
  shorter cadence costs the operators only two more transactions per epoch; claimants are not affected because a
  claim collects every epoch since the last one.
- **Scale.** `tree.maxDepth` is 24 (16,777,216 leaves). Each level adds one 32-byte sibling to a claim; the binding
  VM limit is the 10,000-byte unlocking bytecode, reached at depth 292 by linear extrapolation
  ([`docs/DEPTH.md`](docs/DEPTH.md)). A pool with one state NFT serializes claims (they can chain within a block);
  `tuai deploy --shards K` splits it into K state NFT and reward token pairs with the same contracts, so K claims
  built from one view of the chain confirm together and a claim stays the same size (ADR
  [0013](docs/decisions/0013-sharded-pool.md), sizes in [`docs/DEPTH.md`](docs/DEPTH.md#sharded-pool)).
- **Root authority.** 2 of 3 operator keys propose; the root becomes claimable after `delay` blocks (144 in
  production, about one day) and anyone can activate it. The delay is an audit window, not a veto.
- **Receipt layout.** `key(32) || next(32) || claimed(8 LE)` with `key = sha256(lockingBytecode)`, kept in the vault
  as a list sorted by key. A first claim spends its predecessor as proof that no receipt exists yet. Receipts never
  sit in the claimant's wallet, so burning one cannot reset a claim (ADR [0002](docs/decisions/0002-claim-pool-and-receipts.md)).
- **Leaf contents.** Link method (1 byte), cumulative amount (8 bytes), locking bytecode. The method byte records
  how the address was linked, so a watcher knows which leaves it can check. Chipnet epoch 3 carries methods 0 and 2
  side by side from the sponsor's own responses ([`docs/MEASURED.md`](docs/MEASURED.md#real-distribution-epoch-chipnet)).
- **Link verification.** Method 0 (address in the Folding@home name) is checked by `tuai watch --fah` against the
  public daily file. Method 1 (FoldingCash's own mapping) is checked by `tuai watch --links` against a BCH signed
  message from the linked address naming the Folding@home user, published with the epoch inputs
  ([SPEC section 8](docs/SPEC.md#8-signed-compatibility-links)). Method 1 leaves without one are listed as unverified.
  Method 2 (a legacy BTC address in the Folding@home name) is checked by `tuai watch --fah` from the same public file,
  with no mapping database (ADR [0015](docs/decisions/0015-legacy-btc-leaves.md)).

## Trust boundaries

- **Contracts enforce:** the payment amount and destination, one receipt per locking bytecode, 2 of 3 signatures for
  a new root, the delay before it pays, and that pool tokens leave only through claims and pushes (which pay the same
  leaf and update the same receipt). Nothing in the contracts
  lets anyone withdraw the pool, so unclaimed rewards stay claimable.
- **Operators decide:** the content of each root. Two operators can publish a wrong root; the inputs hash and the
  delay make it visible before it pays, but do not block it.
- **FoldingCash decides:** eligibility and amounts (the distribution API) and method 1 address links. The Folding@home
  daily files are taken as published.
- **Recipients and relayers:** anyone may submit a claim, an activation, an arm or a push; none can change where
  tokens go. A push may spend up to `pushSats` of the vault's BCH; the operator decides how much BCH to leave there.
- **The chipnet demo relayer** holds one chipnet key with a small balance and nothing else (no operator, payer or
  mainnet key). It checks every output before sending (leaf, pool, vault or its own change; the exact token amount;
  a fee cap) as a second guard behind the contracts. It runs only on chipnet: the network is a constant in code and
  the config must list chipnet alone (ADR [0009](docs/decisions/0009-chipnet-relayer.md)).

### Why leaving out a receipt does not pay twice

Receipts live in the vault as one list sorted by key; they never sit in a claimant's wallet. A first claim must spend
the receipt just before its own key, and the contract reads that receipt's real commitment: it pays only if
`P.key < key < P.next`. Once a key is in the list, the receipt before it points at that key, so no receipt in the vault
can pass the check for it again, and a receipt-shaped NFT of any other category is refused. The own receipt can only
be spent by a claim that puts it back in the vault with the new cumulative amount, so it cannot be burned, moved out
or reset to zero, and an activation may not carry any token input. Operators publish roots but never write a claimed
amount: only a claim transaction does, so a new root that lists a leaf lower or unchanged pays it nothing.
[`tests/receipt-omission.test.ts`](tests/receipt-omission.test.ts) runs each of these attempts on the CashScript VM,
and on chipnet the node refused a duplicate first claim on the recorded pool and every "Try to claim again" from the
page ([MEASURED](docs/MEASURED.md#chipnet), [claims from the page](docs/MEASURED.md#chipnet-claims-from-the-page)).

## Cost

From [`docs/COST.md`](docs/COST.md) (generated from measured sizes and live mainnet distributions; price and time of
measurement are in that file):

- **Operators:** 2,709 sat per epoch (propose 1,025 bytes, activate 1,684 bytes), whatever the number of recipients.
  Push at 1,000 recipients: 1,077,187 sat per epoch in fees and dust.
- **Recipients:** a first claim at depth 9 was 1,899 bytes on chipnet, paid by the claimant together with 1,000 sat
  of receipt dust; a later top-up claim was 1,748 bytes. From 100 recipients up, a recipient who claims once every 3
  epochs or less often costs no more in fees and dust than the pushes it replaces.
- Push is cheaper for very small recipient lists, which is what the sponsor runs today (1 to 3 recipients per month).

## Run it

Requires Node 22.

```sh
npm ci
npm test            # every unit, contract and CLI test (offline, mock network)
npm run demo:mock   # the full CLI flow on the mock network: deploy, propose, activate, claims, epoch 2, watch
npx tsx bin/tuai.ts epoch verify deployments/chipnet/epoch-2.json   # rebuild the chipnet root from committed inputs
```

Other scripts: `npm run vectors` (test vectors), `npm run contracts` (compile `contracts/*.cash`),
`npm run claim-sizes` (sizes and `docs/DEPTH.md`), `npm run cost` (`docs/COST.md`), `bash scripts/gerbang-ujian.sh`
(lint, typecheck, contract compile check, tests).

### Tests

`npm test` runs every unit, contract and CLI test offline, including the mock-network runs of the full flow.
`.github/workflows/test.yml` runs the same `npm ci` and `npm test` on every push and pull request; the badge at the
top of this page shows the latest run.

### Claim page

`npm run web:dev` serves the claim page from `web/`; `npm run web:build` writes it to `dist/` together with the
committed epoch files under `/epochs/<network>/`. Enter an address (q or z, with or without the prefix): the page
finds the leaf, recomputes the root in the browser, compares it with the root the pool holds on chain (read over an
Electrum WebSocket), shows the claimed and claimable amounts from the vault receipt, and gives the claim command. A
root that differs from the published file is shown as a named warning. English and Malay. `npm run e2e` runs the
browser tests on WebKit (iPhone 13) and Chromium. The page runs at <https://tuai.sasateguh.com>; see [ADR 0007](docs/decisions/0007-claim-page.md).
On chipnet the address card also offers **Claim now**, sent by the demo relayer (`GET /api/relay/status`,
`POST /api/relay/claim`), and **Try to claim again** on a claimed leaf, which shows the contract's and the node's
refusal; see [ADR 0009](docs/decisions/0009-chipnet-relayer.md) and [Trust boundaries](#trust-boundaries).

The result also lists the address's cumulative amount in every published epoch and the top-up each epoch added.
The **Activity** page (<https://tuai.sasateguh.com/#/activity>) lists every recorded transaction of every chipnet
run in the order it was sent, with an explorer link, size and fee; transactions the node refused are shown with the
node's message and no link. `scripts/tx-index.ts` builds that list from each `deployments/<run>/transactions.json`
and the site serves it as `/epochs/<network>/transactions.json`. Below the record, the page reads the pool
contract's history over Electrum and lists any transaction the record does not hold, such as a claim made later.

### Proof endpoint

The same static site serves the published epoch files, so any wallet, script or other site can fetch a proof's
inputs without running the CLI:

```
https://tuai.sasateguh.com/epochs/<network>/index.json      # {"network": ..., "epochs": [...]}
https://tuai.sasateguh.com/epochs/<network>/pool.json       # contract addresses, token category, deploy txid
https://tuai.sasateguh.com/epochs/<network>/epoch-<n>.json  # leaves, root, inputsHash, manifest
https://tuai.sasateguh.com/epochs/<network>/inputs/<file>   # hashed inputs the epoch was built from
https://tuai.sasateguh.com/epochs/<network>/transactions.json  # every recorded transaction, by run
```

```sh
curl -s https://tuai.sasateguh.com/epochs/chipnet/index.json
curl -s https://tuai.sasateguh.com/epochs/chipnet/epoch-2.json | jq -r .root
npx tsx bin/tuai.ts epoch verify deployments/chipnet/epoch-2.json   # in a clone: the same root, rebuilt from inputs
```

The files are the ones committed under [`deployments/`](deployments/). They are sent with open CORS for `GET`, a
short cache lifetime and `no-transform`, so a CDN does not rewrite them. The files are not trusted on their own: the
page and the CLI compare the root they compute with the root the pool holds on chain. Deployment is one static
container ([`deploy/`](deploy/), [`Dockerfile`](Dockerfile)) that holds no keys.

### Watcher

Anyone can check the operators without trusting them. `tuai watch --network chipnet --deployment deployments/chipnet`
reads the pool state NFT from every recorded propose and activate transaction and compares its root and inputs hash
with values rebuilt from the committed epoch files and inputs; any difference exits 1 and is named.
`npm run watch-report` also downloads the public Folding@home daily summary once, rebuilds the sponsor's real push
distributions as an off-chain epoch and checks each leaf's method 0 link. The tracked
[`reports/watch-chipnet.json`](reports/watch-chipnet.json) holds only roots, hashes and counts; results per address stay
local. The last run is in [`docs/MEASURED.md`](docs/MEASURED.md#watcher).

### Command line

`npx tsx bin/tuai.ts <command> [--network chipnet|mainnet|mock] [--json]` (see
[ADR 0004](docs/decisions/0004-epoch-files-and-cli.md)). Keys are read from `state/keys/` and never printed. Exit
codes: 0 done, 1 failed or a difference found, 2 usage, 3 not yet possible (timelock, API interval). `--run <name>`
keeps a second pool on the same network in its own record (`state/runs/<network>-<name>.json`,
`deployments/<network>-<name>/`).

```sh
tuai epoch build --source api --start 2026-10-01T00:00:00Z --end 2026-11-01T00:00:00Z --amount 1000
tuai epoch build --source fixture --file allocations.json [--previous deployments/chipnet/epoch-1.json]
tuai epoch verify <epoch file>          # rebuild a root from its inputs
tuai watch --epoch <file> [--fah daily_user_summary.txt]   # recompute, check links, compare with chain
tuai watch --deployment deployments/chipnet   # every epoch's root and inputs hash on chain vs recomputed
tuai token genesis --amount <units>     # test reward token held by the payer key
tuai deploy [--vault-sats N] [--shards K]   # pool, vault, receipt list head and root gate in one transaction
tuai propose --epoch <file> [--operators 1,3]   # two of three operators
tuai activate                           # anyone, once the pending root is old enough
tuai claim <address> --epoch <file> [--payer <key>]   # pays the leaf's own address
tuai arm                                # anyone, once the active root stood pushDelay blocks
tuai push <address> --epoch <file>      # pays a balance of at least pushMinimum; the vault's BCH pays the fee
tuai relay --optins <file> [--dry-run]  # chipnet relayer: claim for opted-in leaves at or above their threshold
tuai status                             # payer balance, active and pending roots, blocks left
tuai budget                             # mainnet spending against the configured limit
tuai fund demo-5 [--sats N]             # BCH between project keys only
tuai demo allocations --round 1|2 --out <file>   # demonstration tree (ADR 0006)
tuai demo double-claim <address> --epoch <file>  # records the refusal of a second claim
```

## Integrating with FoldingCash

[`docs/INTEGRATION.md`](docs/INTEGRATION.md): the distribution API becomes the input of each epoch, the release
contract's fund key sends each period's tokens to the pool vault, and the per-epoch operator steps.

## Configuration

Every value that can change (networks, Electrum servers, timelock lengths, push delay, minimum and BCH limit, tree depth, shards per new pool, operator keys, fee and dust
values, sponsor API settings, mainnet spending limit) lives in [`config/tuai.json`](config/tuai.json). CLI text lives
in [`lang/en.json`](lang/en.json) and [`lang/ms.json`](lang/ms.json).

## Known limits

- Claims are larger than a push output: about 1.9 kB for a first claim at depth 9. The contract was kept readable
  rather than hand-optimized; 20-byte receipt keys and a hand-written script are recorded options in ADR 0002.
- A pool with one shard (the recorded chipnet pools) sends every claim through one state UTXO, so two claims in the
  same moment conflict and one must be rebuilt. Sharded pools remove that for claims on different shards, but two
  first claims that share a predecessor receipt still conflict, and each epoch needs one activation per shard, each
  a full delay after the previous one (ADR 0013). No sharded pool has run on chipnet.
- Operator keys are fixed in the gate. Rotating them means a new deployment.
- The CLI signs a proposal with two operator key files on one machine.
- A signed link proves that the key of a method 1 address names a Folding@home user, not that the user controls that
  Folding@home account, and the contracts do not require one: an unverified method 1 leaf still pays.
- The sponsor's production query (user type 8) returned one recipient for October 2026, so epochs 1 and 2 of the
  chipnet pool use five project demo keys and synthetic leaves nobody holds a key for (ADR
  [0006](docs/decisions/0006-chipnet-demonstration.md)). Epoch 3 adds the sponsor's October and November 2026
  distributions for all user types: 69 addresses, of which 68 are legacy BTC addresses mapped to the P2PKH script with
  the same hash160 and checked by the watcher against the public Folding@home file alone (ADR
  [0015](docs/decisions/0015-legacy-btc-leaves.md)). The tokens on chipnet are the project's test token, and nobody in
  the project claims a participant's leaf.
- Chipnet nodes read a block-count sequence lock as ten one-minute blocks per unit at the time of the demonstration,
  so the demo delay of 3 took 30 blocks (ADR 0006).
- The 300-leaf chipnet demonstration ran the version 1 contracts (kept in `src/contracts/artifacts/v1/`); the push
  path ran on two later chipnet pools (five leaves, and the 300-leaf tree). Pushes open only between `pushDelay` blocks after activation and the next proposal.
- Mainnet epoch 2 is built from the sponsor's real October and November distributions (370 leaves, 68 legacy BTC
  leaves) and pays the project's own test token, with no value, not FLDCH (`docs/MEASURED.md`, "Real distribution
  epoch (mainnet)"); the project does not claim or push a participant's leaf, and pushes, top-ups and the relayer ran
  on chipnet only. Epoch 1 before it held five project demo keys and synthetic leaves (`docs/MEASURED.md`, "Mainnet
  claim with a test token").
- The claim page claims through the chipnet demo relayer, through the
  user's own WizardConnect wallet on chipnet or mainnet, or shows the CLI command. A claim was signed by Cashonize v0.15.2 over
  WizardConnect on chipnet (txid `96bfbbc12ad9f9df4c027292531965702b378f6d1509e0d6b9df233d150c5eff`,
  `docs/MEASURED.md`, "Claim from a third-party wallet (chipnet)"). On mainnet the same Cashonize build claimed its
  own leaf of epoch 2 from the live page (txid `943d2b0514ae56e0b134fa4a520eaefe6e075e64b552a9c3e3e8a8e3a554af91`,
  `docs/MEASURED.md`, "Claim from a third-party wallet (mainnet)"). Cashonize is the only third-party wallet tried;
  Paytaca was not tested. The relayer claims when a user presses the button,
  or for leaves in an opt-in file the relayer operator holds once their threshold is reached (`tuai relay`); a
  signed opt-in request from the leaf holder is not built.

## AI disclosure

The code and documents in this repository were written by an AI coding agent working under the direction of the
repository owner. The owner chose the problem, set the requirements and constraints, and reviews the results.
On-chain measurements in `docs/MEASURED.md` come from transactions the tools in this repository broadcast.

## License

MIT, see [LICENSE](LICENSE). The page loads the WizardConnect libraries (`@wizardconnect/core`,
`@wizardconnect/dapp`, LGPL-3.0) unmodified from npm, as a separate file, only for a wallet claim.

## Work with Sasa Teguh

[![Work with Sasa Teguh: book a call](https://raw.githubusercontent.com/sasateguh/.github/main/assets/work-with-sasa-teguh.png)](https://sasateguh.com/book)

I built this project. I run [Sasa Teguh](https://sasateguh.com), a studio in Malaysia that builds websites found on Google and in AI answers, and sets up systems like this one for businesses.

[Book a call](https://sasateguh.com/book) · hello@sasateguh.com · [More from Sasa Teguh](https://github.com/sasateguh)
