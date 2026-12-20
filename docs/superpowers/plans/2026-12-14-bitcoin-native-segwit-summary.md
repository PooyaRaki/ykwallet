# Bitcoin native SegWit: summary and rulings

What was built from the [design](../specs/2026-12-14-bitcoin-native-segwit-design.md) and the
[plan](2026-12-14-bitcoin-native-segwit.md), the calls made along the way, and what is left.
Branch `feat/bitcoin-native-segwit`, pushed to `origin`. No pull request yet.

## What was built

- **One seed, two keys.** Setup writes the Ethereum key (`m/44'/60'/0'/0/0`) in the OpenPGP signature slot and the
  BIP-84 Bitcoin key (`m/84'/0'/0'/0/0`) in the authentication slot. It sets touch `fixed` on both, checks both, and
  prints both addresses on stdout (Ethereum, then Bitcoin). It can also generate both keys on the card, or restore
  them from a seed phrase.
- **Overwrite warning.** Before replacing either slot, setup names every key it would destroy: the Ethereum address,
  the Bitcoin address (its bitcoin is lost unless the phrase is kept), or another key such as an SSH key. It then
  asks for `overwrite`.
- **Card layer.**
  - Reads the authentication slot: its data objects C3/C9/D0/D8 and CRT `A4 00`.
  - Card policy for Bitcoin: the slot holds a key, the key is secp256k1, and its touch policy is on.
  - A Bitcoin allowlist that permits only the read commands, VERIFY PW1 in mode 82 and INTERNAL AUTHENTICATE.
  - A verified session that asks the PIN once, signs several digests with one touch each, normalises each signature
    to low-S and checks it against the slot key.
- **Config.** A `bitcoin` section: `network` (`mainnet` by default, or `signet`) and an Esplora URL for each network
  (mempool.space by default).
- **Shared HTTP.** The bounded request (no redirects, a timeout, a response size cap) moved from the Safe client to
  `shared/http`, so the Safe client and Esplora use the same code.
- **`ykwallet btc`:**
  - `address`: proves the key with the PIN and one touch, then prints the address. Works offline.
  - `balance` (online only): prints the confirmed and unconfirmed balance and each unspent output, largest first.
    No PIN.
  - `send <address> <amount|max> [--fee-rate]` (online only):
    - refuses an address of the other network before any request;
    - spends confirmed outputs only, returns change to the same address, and signals RBF;
    - shows the payment with any fee warning, and signs only on `y`;
    - asks the PIN once, then needs one touch per input;
    - re-checks the signatures and the fee, broadcasts, and requires the server to answer our own txid.
  - The default fee rate is the 3-block estimate, raised to at least 1 sat/vB.
- **Docs.** New `docs/btc.md` and `docs/roadmap.md`. Updated README, setup.md, services.md, architecture.md,
  SECURITY.md and AGENTS.md.

## Commits

| Commit    | Title                                                             |
| --------- | ----------------------------------------------------------------- |
| `3da1c9d` | docs: add the Bitcoin native SegWit design, plan and handoff      |
| `643a170` | docs: add a roadmap of planned work                               |
| `e8e9174` | build(deps): add @scure/btc-signer                                |
| `bba81e6` | refactor(http): move the bounded HTTP request into shared         |
| `5158bff` | feat(config): add the Bitcoin network and its Esplora servers     |
| `20007e3` | feat: put a Bitcoin key in the OpenPGP authentication slot        |
| `6cbe184` | feat(btc): receive and send bitcoin with ykwallet btc             |
| `83e32f2` | docs(agents): add the btc module to the layer rules               |
| `5ff8ed3` | docs: document the Bitcoin wallet                                 |

All commits are signed with the owner's key and carry no attribution trailers. Each code commit builds and passes its
tests on its own. The card changes and setup are one commit: the derivation, policy and allowlist changes alter
signatures setup uses, so neither compiles alone.

After these commits, 3 tests were added (not yet committed); see [Tests added after the push](#tests-added-after-the-push).

## Final review

A fresh reviewer read the whole branch against the spec, the plan's review focus and AGENTS.md. It found no Critical
issues and confirmed the money path: bigint arithmetic, an upper-bound vsize, re-checked signatures, and an exact txid
match. It also confirmed strict address decoding, the card-swap check, the allowlists and the PIN zeroing.

The four Important findings and what was done:

1. **A fee estimate below 1 sat/vB broke a plain `btc send`.** The error was about `--fee-rate`, a flag the user had
   not typed. Fixed: the default rate is now `max(estimate, 1)`; a typed rate below 1 is still refused.
2. **"No key was written" after a partial import.** When the Ethereum import succeeded but the Bitcoin import failed
   three times, setup said to destroy the seed phrase. Fixed: a new message says the Ethereum key may be on the card,
   to keep the phrase and to run setup again with option 3.
3. **Setup replaced the authentication key without asking.** An SSH key, or a funded Bitcoin key, was destroyed with
   no warning, or with a warning that spoke only of Safes. Fixed: setup reads both slots and the overwrite box names
   every key it would destroy.
4. **A server inflating every fee estimate never trips the rate warning.** The warning compares against the same
   server's estimates. Docs fixed: `docs/btc.md` no longer says the warning catches this. No code change (see the
   rulings).

## Rulings I made

Calls that the spec or plan did not settle, with what each costs if it is wrong.

### Choices with a real cost

- **Library version.** `@scure/btc-signer` 2.4.1 instead of 2.5.0, with no @noble or @scure bumps. Yarn's 7-day
  package-age gate blocks every 2.5 release, and 2.4.1 matches the noble and scure versions already in use. Cost:
  one minor version behind until the gate clears.
- **Bitcoin defaults written to disk.** `ykwallet mode`, and the Safe service prompt, write the `bitcoin` defaults
  into the config file, as they already write `txServices: {}`. The reviewer mildly disagreed; I kept it. Cost: if
  the default Esplora URLs change later, existing files keep the old ones.
- **Setup loads the config before discovery.** The network is needed for the Bitcoin address. Cost: a broken config
  file stops setup before any card is touched (stated in the flow doc).
- **Reset wording follows the code.** The spec says setup "resets the whole OpenPGP app", but the code resets it only
  on a blocked admin PIN. The docs say exactly that, and that PIV is never touched.
- **An unreadable authentication key counts as "another key".** Setup warns and asks for `overwrite` rather than
  failing, which protects RSA and Ed25519 SSH keys. Cost: a card communication fault at that moment shows a warning
  that is not real before the run fails later.
- **No fixed sat/vB ceiling** for finding 4. The spec ties fee warnings to the server's estimates and to the share of
  the amount. Cost: a lying server can raise the default fee until the share-of-amount warning fires.
- **`policyReminder` reworded** to "ykwallet refuses to sign with this card", because a gap can now be the Bitcoin
  touch policy, which `safe sign` does not check. Cost: wording only.
- **`--fee-rate -1`** is refused by the router as a flag with no value, not with the fee-rate format message. It is
  still a refusal.
- **"No" at the send confirmation** exits 1 with "Nothing was signed or sent", before any PIN, like setup's abort.
- **Card discovery reads one more data object** (the authentication touch policy, `D8`) on every card, for the
  Ethereum commands too.
- **The `btc` commands each verify the PIN once and end their card session with a reset.** PW1 in mode 82 stays
  verified for the whole session, so the touch policy, not the PIN, stops a second signature within a session.

### Deviations from the plan's wording

- **`formatBtc` pads to 8 decimals itself.** btc-signer's `Decimal.encode` trims trailing zeros.
- **Wrong network vs invalid address.** `outputScriptFor` decodes with the other network too, to tell the two apart:
  btc-signer reports a `tb1` address on mainnet as a base58 error.
- **`finalizeTransaction` verifies every signature** (count, low-S, key) before finalising. btc-signer's `finalizeIdx`
  does not verify.
- **Allowlist matching.** `assertAllowedApdu` accepts an APDU when any entry for its header accepts the data (before:
  the first entry only). READ PUBLIC KEY and GENERATE now have two entries each (`B6 00`, `A4 00`), and every entry
  still fixes its data exactly.
- **Fee estimates carry the 3-block target in their type.** `fetchFeeEstimates` returns `TargetedFeeEstimates`, so the
  default rate needs no cast or dead branch. An answer without that target says `missingTarget`.
- **zod `.prefault({})`, not `.default({})`,** for the `bitcoin` section, so missing keys get their inner defaults.
- **Restore test.** It uses a random phrase and passphrase and compares with addresses derived from them. Setup
  refuses an empty passphrase, so the published vector cannot be typed; that vector is tested in `core/crypto`.
- **Broadcast check.** The answer must equal our txid exactly. The server's text in errors is cut to 300 characters.
- **The HTTP layer takes headers as given.** The Safe client builds its own and keeps its 401/403 hint.

### Structure and naming

- **Where the network line lives.** It is `BTC_TX_MESSAGES.networkNotice` in `btc/tx`, because the btc commands may
  not import the btc group's own files.
- **Btc prefix.** Sub-module names carry it (`BtcAddressModule`, `BTC_ADDRESS_MESSAGES`), so they never clash with the
  Ethereum address module.
- **Shared output helpers.** Largest-first ordering and the sum of outputs live once, in
  `btc/tx/unspent-outputs.ts`, shared by the spend plan and balance.
- **Session naming.** The session functions are `discoverBitcoinKeys` and `withVerifiedBitcoinKeySession`. The module
  exposes `discoverBitcoin` and `withVerifiedBitcoinSession`, as planned.
- **Test helper files split** to stay under Biome's limits: `faker-bitcoin.ts`, `fake-setup-card-keys.ts`,
  `btc-run.ts`, `btc-send-run.ts` with its `.types.ts`, and `esplora-answers.ts`.
  - FakeHttp gained a `respond` answer built from the request.
  - The fake card gained `highS`, `emptyAuthSlot` and the authentication-slot options.
- **Send service split.** It is `openPayment`, `planPayment`, `confirmPayment` and `signPayment` (Biome's statement
  limit), with `PaymentNetwork`, `PlannedPayment` and `SpendScripts` types.
- **Test locations.** The `btc --help` and unknown-word tests sit in `app.module.test.ts`, beside the `safe` ones.
- **AGENTS.md** names `modules/btc` beside `modules/safe` in the layer rules.

## Minor issues

Fixed after the push:

- **Dust limit by recipient type.** The limit now comes from the recipient's script type: P2PKH 546, P2SH 540,
  P2WPKH 294, P2WSH and P2TR 330. Any other type gets the highest, 546. Change, always P2WPKH, keeps 294. Tests: one
  per type, at the limit and one sat below.
- **A non-secp256k1 authentication key** now gets a refusal that points to `setup` (`notBitcoinKey`), not a parse
  error. `readBitcoinIdentity` reuses setup's `readAuthenticationKey`, so both classify the slot the same way. Tests:
  card identity, and `btc address` end to end.
- **Docs.**
  - SECURITY.md lists `D8` among the GET DATA reads of every list.
  - btc.md says a restore needs the same passphrase, and that standard wallets use `m/84'/1'/…` on signet while
    ykwallet uses `m/84'/0'/…`.
- **`amount.test.ts`** generates its amounts. The expected satoshis are worked out independently of the parser; only
  boundary values stay fixed.

Left as they are:

- **Fee estimates are fetched, and required, even with `--fee-rate`.** They feed the rate warning; failing closed when
  the server is broken is defensible.
- **`ykwallet setup` prints two lines on stdout.** Scripts that read one address break. It is documented in setup.md;
  the repo has no CHANGELOG, so mention it in the pull request or release notes.

More rulings from these fixes:

- **Unknown script types get the highest dust limit (546),** so the planner never lets through an output nodes refuse.
  Cost: a payment to an exotic script just above its own real limit is refused.
- **An unreadable authentication key makes the `btc` commands refuse the card** (`notBitcoinKey`), as setup treats it
  as "another key". Cost: a card communication fault during that one read shows as this refusal instead of a
  transport error.

## Tests added after the push

These cover behaviour that already exists, so they passed at once. Each was then checked against a deliberate
regression, which it caught:

- **Bitcoin allowlist vs setup commands.** `BITCOIN_SIGN_COMMANDS` refuses every setup-only command (setup's list
  minus the read commands), and holds every read command. Adding TERMINATE DF to the Bitcoin list makes it fail.
- **Setup list vs Bitcoin signing.** `SETUP_COMMANDS` refuses VERIFY PW1 in mode 82 and INTERNAL AUTHENTICATE, so
  setup cannot sign with the Bitcoin key.
- **BIP-143 amount commitment.** Raising one input's amount, as a lying server would, changes that input's digest and
  only that one, and a signature over the lie does not verify against the true digest. Making the digest ignore the
  amount makes it fail.
