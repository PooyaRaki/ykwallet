# Bitcoin native SegWit wallet

## Intent

ykwallet becomes a Bitcoin wallet as well as an Ethereum signer. The YubiKey holds a Bitcoin key next to the Ethereum
one, and with it a person can receive to a native SegWit address (P2WPKH, `bc1q…`) and send from it, the card signing
every input. The key never leaves the card.

The CLI is the first front end. A desktop app is planned later and will drive the same flows through a GUI, so all
wallet logic (keys, addresses, coin selection, fees, transaction building, the Esplora client) must stay free of the
terminal: the CLI is a thin layer on top.

```text
ykwallet setup                 writes the Ethereum key and the Bitcoin key (one seed phrase)
ykwallet btc address           proves the Bitcoin key, prints its bc1q… address           (offline and online)
ykwallet btc balance           balance and the unspent outputs it is made of               (online)
ykwallet btc send <address> <amount|max> [--fee-rate <sat/vB>]                             (online)
```

## Goals

- **One seed phrase, two keys.** `setup` writes both keys on every run:
  - Ethereum: `m/44'/60'/0'/0/0` into the OpenPGP **signature** slot, as today.
  - Bitcoin: BIP-84 `m/84'/0'/0'/0/0` into the OpenPGP **authentication** slot.
  - New seed: one phrase is shown; it restores both wallets in any standard wallet (MetaMask, Sparrow, Electrum, a
    Ledger). Restore: one phrase is typed and both keys come back.
  - On-card generation: each slot generates its own key; nothing can be backed up, as today.
  - A card set up before this change has no Bitcoin key; its owner runs `setup` again with their phrase.
- **One address per card.** The card holds one private key per slot and cannot derive children, so the wallet has
  one receive address, and change goes back to it. This is a hardware limit, not a choice; the docs say so, with its
  privacy cost (anyone can link every payment to the address).
- **`ykwallet btc address`** discovers the cards, lets the user pick one, verifies the user PIN, has the card sign 32
  random bytes with the authentication key (one touch), verifies the signature against the slot's public key, and only
  then prints the address. Same proof idea as `ykwallet address`.
- **`ykwallet btc balance`** (online) prints the confirmed and unconfirmed balance and each unspent output: amount,
  whether it is confirmed, its outpoint. Text calls them "unspent outputs" (never "coins").
- **`ykwallet btc send <address> <amount|max> [--fee-rate <sat/vB>]`** (online):
  1. Validate the destination for the configured network; refuse an address of another network.
  2. Fetch the unspent outputs and the fee estimates from Esplora.
  3. Select inputs among **confirmed** outputs, build the transaction (P2WPKH inputs, one recipient output, change to
     our own address unless it would be dust, in which case it goes to the fee), RBF signalled.
  4. Show, on stderr, everything signed: recipient address in full, amount, fee in sat and sat/vB, change, number of
     inputs (= touches). Ask to confirm.
  5. Read the user PIN once, then for each input: show `touch 2 of 3`, sign its BIP-143 sighash with INTERNAL
     AUTHENTICATE, normalise to low-S, verify against the public key.
  6. Finalise, check the fee equals what was shown, broadcast, print the txid on stdout.
- **`max`** sends every confirmed output minus the fee, with no change output.
- **Amounts** are typed in BTC as a decimal with at most 8 places and parsed exactly to satoshis (`bigint`, no
  floating point). A recipient amount below the dust limit is refused.
- **Fee rate**: `--fee-rate` if given, otherwise the Esplora estimate for about 30 minutes (the 3-block target). A fee
  that is unusually high (relative to the amount, or a rate far above the estimates) gets a warning line on the
  confirm screen.
- **Networks**: mainnet (`bc1q…`) and signet (`tb1q…`). Every Bitcoin command names the network in its first line.
- **Card policy for Bitcoin**: the `btc` commands refuse a card whose authentication slot is empty (pointing to
  `setup`), whose authentication key is not secp256k1, or whose authentication touch policy is not one the policy
  accepts. The rest of the policy (firmware, KDF, blocked PINs) applies as it does to Ethereum signing.
- **Roadmap**: [docs/roadmap.md](../../roadmap.md) lists PSBT signing and the `ykwallet eth` group.

## Non-goals

- PSBT import/export and offline signing (roadmap).
- Moving the Ethereum commands under an `eth` group (roadmap).
- More than one address, xpubs, address gap scanning, legacy/nested-SegWit/Taproot **receive** addresses. (Sending
  **to** any standard address type of the network is supported.)
- Coin control, several recipients in one send, fee bumping. RBF is signalled on every send so
  that the later `ykwallet btc bump` (roadmap) can replace a stuck transaction; only the card can sign the
  replacement, so no other tool can bump it.
- Running our own Bitcoin node or Electrum protocol support.
- Testnet3/testnet4 and regtest.

## Anti-goals

- A send that shows one thing and signs another: what is shown must come from the same transaction object that is
  signed, and the fee is recomputed from it after finalising.
- Floating point anywhere near an amount.
- Trusting the server beyond what the protocol forces: BIP-143 commits to each input's amount, so a lying server can
  only make the signature invalid (the broadcast fails), not make us overpay silently through a wrong input amount.
  Fee estimates are trusted only within the warning above.
- Bitcoin logic inside a command or touching the terminal (the desktop app could not reuse it).
- Weakening the Ethereum path: the PIN-once and touch policy of the signature slot stay as they are.

## Constraints

- Everything in [AGENTS.md](../../../AGENTS.md): module/route/command/service split, zod schemas for arguments,
  messages files, no casts, TSDoc, import order by length, layers enforced by `src/layers.test.ts`, faker in tests.
- YubiKey OpenPGP app, firmware 5.7+, secp256k1 on the authentication slot (`C3` algorithm attributes, `A4 00` CRT).
  PIV cannot hold secp256k1 keys and is never touched (macOS smart-card login keeps working).
- The authentication key signs with **INTERNAL AUTHENTICATE** (`00 88 00 00`). It is authorised by **PW1 in mode 82**,
  which stays verified for the whole session: unlike the signature slot, "PIN valid for one signature" does not cover
  it. So every Bitcoin command opens its own session, verifies the PIN once, signs, and closes with a card reset, as
  the Ethereum path already does.
- `setup` still resets the whole OpenPGP app; anything else a person had in OpenPGP (an SSH or GPG key) is wiped, as
  today. The docs say so where they already describe the reset.
- Only `setup` writes to the card.
- Online pieces (Esplora) are refused offline, the same way the Safe services are; `btc balance` and `btc send` carry
  `mode: MODE.ONLINE` on their routes.

## Approaches

Considered for the Bitcoin primitives (addresses, serialization, BIP-143, size estimates):

- **A. `@scure/btc-signer` (picked).** Same author and family as the `@noble`/`@scure` libraries the project already
  uses; audited; no WASM. It exposes `preimageWitnessV0` (the BIP-143 hash of an input) and `updateInput` with a
  `partialSig`, so an external signer (the card) fits. Least consensus-critical code of our own.
- **B. `bitcoinjs-lib`.** Most used, but brings `tiny-secp256k1` (WASM) and `ecpair`: a second curve stack beside
  `@noble/curves` and a heavier supply chain.
- **C. Our own implementation.** No dependency, but bech32, serialization and BIP-143 become ours to get exactly right,
  where a bug burns funds.

Picked A for the smallest amount of consensus code we own while staying on the libraries already trusted.

For the key layout, a second seed for Bitcoin (shown and restored separately, or optional per run) was considered and
dropped as too complex for users and for setup; one seed with two BIP-44/BIP-84 paths is what standard wallets do.

## Decided design

### Layers and folders

```text
src/core/crypto      + BITCOIN_DERIVATION_PATH (m/84'/0'/0'/0/0); seed derivation returns both keys
src/core/openpgp     + INTERNAL AUTHENTICATE; auth-slot constants (C3 attributes, A4 CRT, C9 fingerprint, D0 time,
                       D8 touch); import/generate for the auth slot; read the auth public key
src/core/apdu        + the new commands in the allowlists: a BTC_SIGN_COMMANDS list (READ + VERIFY PW1 mode 82 +
                       INTERNAL AUTHENTICATE), SETUP_COMMANDS gains the auth-slot writes
src/core/card        CardInfo gains the auth key (public key, touch policy); a Bitcoin policy check; an auth-slot
                       signer (raw r‖s, low-S, verified against the public key)
src/core/yubikey     a Bitcoin discovery (cards with an auth key), and `signDigestsWithPin`: PIN once, then each
                       digest with a "touch n of N" notice
src/core/config      + `bitcoin: { network, esplora: { mainnet, signet } }`, defaults: mainnet and mempool.space
src/modules/btc/     the group module and route (like modules/safe)
  tx/                library: address from public key, amount parsing, coin selection, transaction build, sighashes,
                       finalisation, fee check; no terminal, no network
  api/               library: the Esplora client (UTXOs, fee estimates, broadcast), zod-validated responses, refused
                       offline
  address/ balance/ send/   feature modules with the standard split
src/modules/setup    writes and checks both keys
```

`modules/btc/tx` and `modules/btc/api` are private to `modules/btc/`, like Safe's. New ranks go into
`src/testing/testing.constants.ts`; `modules/btc` ranks with `modules/safe`, its libraries with Safe's.

### Setup

- The key-origin question stays as it is (new seed / restore / on the card).
- Seed origins derive both keys; the card origin generates both slots.
- The touch policy is set to `fixed` on both slots (`D6` and `D8`).
- The check after setup proves both keys and prints both addresses (Ethereum and `bc1q…`/`tb1q…`).
- Seed display text says the phrase restores both wallets.

### Signing on the authentication slot

- VERIFY PW1 mode 82 with the KDF applied when enabled, PIN buffer zeroed.
- INTERNAL AUTHENTICATE with the 32-byte digest as data; the card returns raw `r‖s`.
- Normalise to low-S, verify with `@noble/curves` against the slot's public key, DER-encode, append
  `SIGHASH_ALL`, pass to `updateInput` as `partialSig`.
- One session for the whole send; closed with a card reset.

### Configuration

```json
{ "bitcoin": { "network": "signet", "esplora": { "signet": "https://mempool.space/signet/api" } } }
```

Network defaults to `mainnet`. Each Esplora URL passes the existing `serviceUrlSchema`.

### Docs

New `docs/btc.md` (commands, one-address model and its privacy cost, networks, configuration), updates to `README.md`,
`docs/architecture.md`, `docs/setup.md`, `docs/services.md` and `SECURITY.md` (the policy on the auth slot, PW1 mode
82). `docs/roadmap.md` is new.

## Left to the builder

- Coin selection strategy (btc-signer's `selectUTXO` is fine if it fits the dust and change rules above).
- The exact "unusually high fee" thresholds, as constants.
- Text and layout of the confirm screen within the content listed above.
- Aligning `@noble/*` versions with what `@scure/btc-signer` pins, so `yarn dedupe --check` passes.
- Test vectors: the BIP-84 vector (mnemonic `abandon … about` → `bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu`) and
  BIP-143 P2WPKH vectors are allowed as fixed values; everything else comes from faker generators in
  `src/testing/faker.ts`.
