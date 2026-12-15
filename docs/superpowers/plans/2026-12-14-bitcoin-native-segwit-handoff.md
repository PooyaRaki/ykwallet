# Handoff: build the Bitcoin native SegWit wallet

You are picking up a feature whose design and plan are finished and approved. Your job is to implement the plan
yourself, task by task, in this session (the "native" way), then have one fresh reviewer check the whole branch, then
commit and push.

## Read first, in this order

1. [AGENTS.md](../../../AGENTS.md): mandatory project rules (file layout, no casts, TSDoc, import order, faker,
   messages files, layers). They override everything below.
2. The spec: [docs/superpowers/specs/2026-12-14-bitcoin-native-segwit-design.md](../specs/2026-12-14-bitcoin-native-segwit-design.md)
3. The plan: [docs/superpowers/plans/2026-12-14-bitcoin-native-segwit.md](2026-12-14-bitcoin-native-segwit.md):
   14 tasks, each with files, exact interfaces, failing tests to write first, and the commands to run.
4. [docs/roadmap.md](../../roadmap.md): what is deliberately left for later.
5. [docs/architecture.md](../../architecture.md): how modules, libraries, routes and layers fit together.

## How to work

- Use the `superpowers:executing-plans` skill and follow the plan in order. Tasks depend on the interfaces of earlier
  tasks; keep names and signatures exactly as the plan's **Interfaces** blocks give them.
- TDD per task: write the listed tests, see them fail, implement, see them pass, then `yarn run check` must pass
  before the next task.
- Branch first: you start on `main`. Create `feat/bitcoin-native-segwit` before any change.
- Do **not** commit per task. When all 14 tasks pass `yarn run check`, dispatch one fresh reviewer (the most capable
  model) on the whole branch against the spec, the plan's Review Focus and AGENTS.md; fix what it confirms; run
  `yarn run check` again; then invoke the `cop` skill once to split, sign and push all commits (spec, roadmap, plan,
  this handoff file and the code). Don't stop to show a commit plan.
- If the plan turns out wrong somewhere (an API differs, a rule conflicts), make the smallest fix that keeps the
  spec's intent, and list it in your final message. If it changes what the user gets, stop and ask.

## Decisions already made with the user (do not reopen)

- **Full wallet, not a signer only.** The user considered "sign PSBTs behind Sparrow/Electrum" and rejected it:
  importing a single-key watch-only wallet into those apps is fiddly and moving files for every payment makes it
  near useless for normal users. A desktop GUI is planned later, so all Bitcoin logic must stay terminal-free.
  PSBT signing (`btc sign`) is on the roadmap as an extra.
- **One seed phrase for both chains.** Ethereum `m/44'/60'/0'/0/0` in the signature slot, Bitcoin BIP-84
  `m/84'/0'/0'/0/0` in the authentication slot. Separate seeds were discussed and dropped as too complex. Every setup
  writes both keys; on-card generation generates both slots (no backup). Existing cards get Bitcoin by rerunning
  `setup` with their phrase.
- **Native SegWit only** (P2WPKH receive). One address per card, a hardware limit (one key per slot, no derivation);
  change returns to that address. Sending to any standard address type of the network is allowed.
- **Networks:** mainnet (default) and signet, chosen in the config file (`bitcoin.network`), not by a flag. Esplora
  server per network, defaults on mempool.space, changeable in the config.
- **Defaults the user approved:** spend only confirmed outputs; change below dust goes to the fee; fee rate from the
  3-block estimate unless `--fee-rate`; warnings (not refusal) for an unusual fee; RBF signalled on every send, no
  `bump` command yet (roadmap; only the card can sign a replacement, so no other tool can bump); `btc address` proves
  the key with PIN and touch and works offline; one PIN per command, the session closed after; setup's final check
  covers both keys and prints both addresses.
- **Library:** `@scure/btc-signer` (same family as the `@noble`/`@scure` packages already used; audited; no WASM).
  `bitcoinjs-lib` and a hand-written implementation were rejected.
- **The Ethereum commands stay where they are.** Moving them under `ykwallet eth` is on the roadmap, not in this work.
- **PIV and macOS login:** ykwallet only uses the OpenPGP app; PIV (macOS smart-card login, slot 9a) is never touched.
  `setup` still resets the whole OpenPGP app, wiping any other OpenPGP key (SSH or GPG) on it. The docs must say so.

## Facts already checked

- `@scure/btc-signer` exports what the plan uses: `p2wpkh`, `p2pkh`, `Address`, `OutScript`, `Transaction`
  (`addInput`, `addOutput`, `preimageWitnessV0(idx, prevOutScript, hashType, amount)`, `updateInput(idx, { partialSig })`,
  `finalizeIdx`, `hex`, `id`, `vsize`, `fee`), `SigHash`, `Decimal`, `NETWORK`, `TEST_NETWORK`.
- It pins exact `@noble/*` and `@scure/base` versions newer than the ones in `package.json`. Bump ours to match so
  `yarn dedupe --check` passes.
- In the OpenPGP card, the authentication slot's data objects are `C3` (attributes), `C9` (fingerprint), `D0`
  (generation time), `D8` (touch); its CRT is `A4 00`; its fingerprint sits at offset 40 of `C5`.
  INTERNAL AUTHENTICATE (`00 88 00 00`) is authorised by PW1 in mode 82, which stays verified for the session.
- `src/testing/fake-card.ts` answers READ PUBLIC KEY by APDU header alone; with two slots it must look at the CRT in
  the data. Every fake must also answer GET DATA `D8`, because `readCardInfo` will read it.
- New folders need ranks in `src/testing/testing.constants.ts` before `src/layers.test.ts` passes (Task 9 lists them).

## Not verified

- Whether Sparrow accepts a watch-only wallet without an xpub. It only matters for the roadmap's PSBT item; don't name
  Sparrow in the docs as supported.
- zod 4's `.default({})` on nested objects: check that an absent `bitcoin` key gets the inner defaults (Task 6 has the
  test).

## The user's standing preferences

- Code a junior developer can follow; keep the codebase small; never weaken a security check or the tests to save
  lines.
- Strictest tooling: never suppress a lint rule in code; change `biome.json` only per file, with a reason.
- Docs never pin exact versions or thresholds in prose; point to `package.json` or the constants file.
- Commits use the owner's configured Git identity and signing key, with no `Co-authored-by` or agent attribution
  (`cop` skill, `.agents/COMMIT.md`).
- Report results plainly: if `yarn run check` fails, say so with the output.
