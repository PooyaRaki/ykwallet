# Bitcoin Native SegWit Wallet Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A P2WPKH (`bc1q…`/`tb1q…`) wallet whose key lives in the YubiKey's OpenPGP authentication slot, derived from
the same seed phrase as the Ethereum key, with `ykwallet btc address | balance | send`.

**Architecture:** Bottom-up through the existing layers. `core/*` learns a second key slot (authentication), its
signing command (INTERNAL AUTHENTICATE under PW1 mode 82) and the BIP-84 derivation; `setup` writes both slots; a new
`modules/btc/` group holds two private libraries (`tx`: pure transaction logic on `@scure/btc-signer`; `api`: the
Esplora client) and three feature modules. No Bitcoin logic touches the terminal, so the later desktop app can reuse
`tx`, `api` and the core layers.

**Tech Stack:** TypeScript on Node (`engines.node`), `@scure/btc-signer`, `@noble/curves`, zod, Vitest, faker.

**Spec:** [docs/superpowers/specs/2026-12-14-bitcoin-native-segwit-design.md](../specs/2026-12-14-bitcoin-native-segwit-design.md)

## Global Constraints

- Every rule in `AGENTS.md`: one kind of object per file (`.types`, `.constants`, `.schemas`, `.messages`), no casts,
  no lint suppression, explicit types, TSDoc on every function, imports ordered by one-line length then
  alphabetically, faker for all test data, every user-facing string in a `.messages.ts`.
- Bitcoin key path `m/84'/0'/0'/0/0`; Ethereum stays `m/44'/60'/0'/0/0`. One seed phrase gives both.
- Ethereum key in the signature slot (CRT `B6 00`, DOs `C1` `C7` `CE` `D6`); Bitcoin key in the authentication slot
  (CRT `A4 00`, DOs `C3` `C9` `D0` `D8`).
- Bitcoin signing: VERIFY `00 20 00 82` then INTERNAL AUTHENTICATE `00 88 00 00` with the 32-byte digest; low-S;
  verified against the slot's public key before use; one session per command, closed with a card reset.
- Networks: `mainnet` (`NETWORK`, `bc`) and `signet` (`TEST_NETWORK`, `tb`). Default `mainnet`.
- Default Esplora: `https://mempool.space/api` (mainnet), `https://mempool.space/signet/api` (signet).
- Amounts are `bigint` satoshis; text in BTC with at most 8 decimals. No `number` ever holds an amount.
- Spend only confirmed outputs; RBF signalled (sequence `0xfffffffd`); version 2; `SIGHASH_ALL`.
- Change below the P2WPKH dust limit (294 sat) goes to the fee; a recipient amount below 294 sat is refused.
- `btc balance` and `btc send` are `mode: MODE.ONLINE`; `btc address` runs in both modes.
- Only `setup` writes to the card. PIV is never touched.
- `yarn run check` passes at the end of every task.
- Commits: none per task. At the very end, invoke the `cop` skill once (memory: commit without pausing).

## Review Focus

- **A server lying about UTXO amounts or fee rates.** Expected: a wrong amount makes the signature invalid (BIP-143),
  never a silent overpay; a fee rate far above the estimates or a fee over 10% of the amount shows a warning before
  the PIN. Test in Task 9 (`feeWarnings`) and Task 13 (confirm screen shows the warning).
- **A destination of the other network, or a malformed/mixed-case bech32.** Expected: refused before any network call
  with a message naming the configured network. Test in Task 9 (`outputScriptFor`).
- **A card swapped between discovery and signing, or a card whose auth key differs from what was listed.** Expected:
  refused, nothing signed. Test in Task 5 (`withVerifiedBitcoinSession`).
- **The card returns a high-S or wrong-key signature.** Expected: high-S normalised; a signature that does not verify
  against the slot key aborts the send before broadcast. Test in Task 4 (`signWithAuthenticationKey`).
- **Broadcast answers a txid that differs from ours, or `max` leaves nothing after the fee.** Expected: error naming
  both txids; `max` with total ≤ fee + dust is refused. Tests in Task 10 and Task 9.

---

### Task 1: Bitcoin network type, dependency, address encoding

**Files:**
- Modify: `package.json` (add `@scure/btc-signer` to `dependencies`, pinned exactly like the others; bump
  `@noble/curves`, `@noble/hashes` and `@scure/*` so they match the versions btc-signer pins), then `yarn install`
  and `yarn dedupe`
- Create: `src/shared/bitcoin/bitcoin.types.ts`, `src/shared/bitcoin/bitcoin.constants.ts`
- Create: `src/core/crypto/bitcoin-address.ts`, test `src/core/crypto/bitcoin-address.test.ts`
- Modify: `src/core/crypto/crypto.constants.ts`, `src/core/crypto/crypto.messages.ts`
- Modify: `src/testing/faker.ts` (`fakeBitcoinNetwork()`, `fakeCompressedPublicKey()`)

**Interfaces:**
- Produces: `type BitcoinNetwork = 'mainnet' | 'signet'`; `BITCOIN_NETWORK = { MAINNET: 'mainnet', SIGNET: 'signet' } as const`.
- Produces: `p2wpkhAddress(publicKey: Buffer, network: BitcoinNetwork): string` — accepts 33- or 65-byte points,
  compresses, returns the bech32 address. `p2wpkhScript(publicKey: Buffer): Uint8Array` (the 22-byte output script).
  `btcNetworkOf(network: BitcoinNetwork): BTC_NETWORK` (`NETWORK` / `TEST_NETWORK`).
- Produces: `BITCOIN_DERIVATION_PATH: readonly number[]` = `[84 + HARDENED_OFFSET, HARDENED_OFFSET, HARDENED_OFFSET, 0, 0]`;
  rename `DERIVATION_PATH` → `ETHEREUM_DERIVATION_PATH` (update its one user).

- [ ] **Step 1: Write the failing tests** in `bitcoin-address.test.ts`:
  - `derives the BIP-84 test vector address` — published vector: the public key of `m/84'/0'/0'/0/0` for mnemonic
    `abandon ×11 about` is `0330d54fd0dd420a6e5f8d3624f5f3482cae350f79d5f0753bf5beef9c2d91af3c` →
    `bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu`.
  - `uses tb1q on signet` — `p2wpkhAddress(fakeCompressedPublicKey(), 'signet')` starts with `tb1q`.
  - `gives the same address for the compressed and uncompressed point` (faker key).
  - `refuses a point that is not on secp256k1` (fixed malformed input: 33 bytes `02` + 32×`ff`).
- [ ] **Step 2: Run** `yarn vitest run src/core/crypto/bitcoin-address.test.ts` — expect FAIL (module missing).
- [ ] **Step 3: Implement** with `p2wpkh` from `@scure/btc-signer` and `secp256k1.Point.fromBytes(...).toBytes(true)`
  from `@noble/curves` for compression; the off-curve error message lives in `crypto.messages.ts`.
- [ ] **Step 4: Run** the test again — expect PASS; then `yarn run check` — expect PASS (layer test: `shared/bitcoin`
  is part of `shared`).

### Task 2: One seed, two keys

**Files:**
- Modify: `src/core/crypto/seed.ts`, `src/core/crypto/crypto.types.ts`, `src/core/crypto/seed.test.ts`

**Interfaces:**
- Produces: `interface DerivedKeys { readonly ethereum: DerivedKey; readonly bitcoin: DerivedKey }` (in
  `crypto.types.ts`); `deriveSigningKeys(words: Uint16Array, passphrase: Buffer, random: RandomBytes): Promise<DerivedKeys>`
  replaces `deriveSigningKey`. The BIP-39 seed is derived once and zeroed once; if the second derivation throws, the
  first sealed key is destroyed before rethrowing.
- `DerivedKey.publicKey` stays the 65-byte uncompressed point for both.

- [ ] **Step 1: Write the failing tests** in `seed.test.ts`:
  - `derives the BIP-84 vector for the bitcoin key` — `abandon … about`, empty passphrase: the compressed form of
    `bitcoin.publicKey` equals `0330d54f…af3c` (Task 1 vector).
  - `keeps the ethereum key unchanged` — the existing Ethereum vector assertions now read `keys.ethereum`.
  - `destroys the ethereum key when the bitcoin derivation fails` — make the second derivation throw the way
    `bip32.invalid-key.test.ts` already does (a fake HMAC that yields an invalid child key), spy on
    `SealedSecret.prototype.destroy` and restore the spy; expect one `destroy` call and the error rethrown.
- [ ] **Step 2: Run** `yarn vitest run src/core/crypto/seed.test.ts` — expect FAIL.
- [ ] **Step 3: Implement** `deriveSigningKeys`; remove `deriveSigningKey`; fix its caller in
  `src/modules/setup/setup.service.ts` only enough to compile (`keys.ethereum`) — Task 6 finishes setup.
- [ ] **Step 4: Run** the test, then `yarn run check` — expect PASS.

### Task 3: OpenPGP key slots, INTERNAL AUTHENTICATE, allowlists

**Files:**
- Modify: `src/core/openpgp/openpgp.types.ts`, `openpgp.constants.ts`, `openpgp-commands.ts`,
  `openpgp-admin-commands.ts`, `public-key.ts`, `card-data.ts`, `openpgp.messages.ts` and their tests
- Modify: `src/core/apdu/apdu.constants.ts` and its test
- Modify every caller of the renamed functions (`card-identity.ts`, `setup-check.ts`, `card-writer.ts`, fakes)

**Interfaces:**
- Produces: `type KeySlot = 'signature' | 'authentication'`.
- Produces: `KEY_SLOT: Readonly<Record<KeySlot, KeySlotTags>>` with
  `KeySlotTags { crt: Buffer; attributes: number; fingerprint: number; generationTime: number; uif: number; fingerprintOffset: number }`
  — signature `B6 00`, `C1`, `C7`, `CE`, `D6`, offset 0; authentication `A4 00`, `C3`, `C9`, `D0`, `D8`, offset 40.
  Add `UIF_AUTHENTICATION: 0xd8` to `DATA_OBJECT_TAG`. `KEY_IMPORT_HEADER` becomes a function of the CRT:
  `keyImportHeader(slot: KeySlot): Buffer` in `openpgp-admin-commands.ts`.
- Produces (replacing the signature-only names): `readPublicKey(transmit, slot): Promise<Buffer>`,
  `generateKey(transmit, slot): Promise<Buffer>`, `importKey(transmit, slot, key: SealedSecret): Promise<void>`,
  `buildKeyImportData(slot, key): Buffer`, `parsePublicKey(response): Buffer`, `parseSlotFingerprint(applicationRelatedData, slot): Buffer`.
- Produces: `verifyUserPin(transmit, pin, kdf): Promise<void>` (PW1 mode 82, params `[0x00, 0x82]`) and
  `internalAuthenticate(transmit, digest: Buffer): Promise<Buffer>` (INS `0x88`, params `[0x00, 0x00]`, 32-byte digest
  in, 64-byte raw `r‖s` out, validated by the existing `rawSignatureSchema`).
- Produces in `apdu.constants.ts`: `READ_COMMANDS` gains GET DATA `D8` and READ PUBLIC KEY with data `A4 00`;
  `BITCOIN_SIGN_COMMANDS = [...READ_COMMANDS, VERIFY 00 20 00 82, INTERNAL AUTHENTICATE 00 88 00 00]`;
  `SETUP_COMMANDS` gains PUT DATA `C3` `C9` `D0` `D8` and GENERATE with data `A4 00`. `SIGN_COMMANDS` unchanged.

- [ ] **Step 1: Write the failing tests:**
  - `openpgp-admin-commands.test.ts`: `builds the authentication import header with CRT A4 00` — the first 12 bytes of
    `buildKeyImportData('authentication', key)` equal `4D 2A A4 00 7F 48 02 92 20 5F 48 20` (protocol constant).
  - `openpgp-commands.test.ts`: `sends INTERNAL AUTHENTICATE with the digest` — header `00880000`, data = the faker
    digest; `refuses a digest that is not 32 bytes` (31 bytes); `verifies PW1 in mode 82` — header `00200082`.
  - `apdu.constants` test (or `card-channel.test.ts`): `BITCOIN_SIGN_COMMANDS refuses PSO:CDS and VERIFY 81`;
    `READ_COMMANDS allows the authentication public key read and refuses its generation`.
  - `card-data.test.ts`: `reads the authentication fingerprint at offset 40`.
- [ ] **Step 2: Run** `yarn vitest run src/core/openpgp src/core/apdu` — expect FAIL.
- [ ] **Step 3: Implement** the slot table and functions; update all callers to pass `'signature'`.
- [ ] **Step 4: Run** `yarn run check` — expect PASS (existing signature-slot tests unchanged in behaviour).

### Task 4: Card facts, Bitcoin identity, policy and signer

**Files:**
- Modify: `src/core/card/card.types.ts`, `card-info.ts`, `card-identity.ts`, `card-policy.ts`, `card.messages.ts`
- Create: `src/core/card/authentication-signer.ts`, test `authentication-signer.test.ts`
- Modify: `src/testing/fake-card.ts`, `src/testing/fake-setup-card.ts`, `src/testing/testing.types.ts`,
  `src/testing/faker.ts` (`fakeCardInfo` gets `authenticationTouchPolicy`)

**Interfaces:**
- `CardInfo` gains `readonly authenticationTouchPolicy: TouchPolicy` (read like `D6`, via `readOptionalData(D8)`).
- Produces: `interface BitcoinKeyIdentity { readonly info: CardInfo; readonly publicKey: Buffer }` (33-byte compressed).
  `readBitcoinIdentity(transmit): Promise<BitcoinKeyIdentity>` — SELECT, card info, fingerprint at the auth offset,
  `readPublicKey(transmit, 'authentication')`; empty slot (zero fingerprint and a refused read) throws
  `CARD_MESSAGES.emptyBitcoinSlot` = `'This YubiKey has no Bitcoin key. Run ykwallet setup again with your seed phrase to add it.'`
- Produces: `bitcoinPolicyRefusal(info: CardInfo, oldFirmware: OldFirmwareRule): string | undefined` —
  `policyRefusal` plus `CARD_MESSAGES.authenticationTouchPolicy(policy)` when `authenticationTouchPolicy` is not in
  `REQUIRED_TOUCH_POLICIES` (joined into the same refusal line).
- Produces: `signWithAuthenticationKey(request: AuthenticationSigningRequest): Promise<Buffer[]>` where
  `AuthenticationSigningRequest { transmit; digests: readonly Buffer[]; publicKey: Buffer; kdf; readPin: () => Promise<Buffer>; onAwaitingTouch: (index: number, total: number) => void }`.
  Reads the PIN once, `verifyUserPin`, zeroes the PIN, then for each digest: `onAwaitingTouch(i + 1, n)`,
  `internalAuthenticate`, normalise with `toLowS`, `secp256k1.verify(sig, digest, publicKey, { prehash: false })` or
  throw `CARD_MESSAGES.bitcoinSignatureMismatch`. Returns 64-byte compact low-S signatures in digest order.
- Fake card: answers `00CA00D8` (option `authUif`, default `02 20`), READ PUBLIC KEY by CRT in the data (`B6 00` →
  signature key, `A4 00` → auth key from option `authPrivateKey`, random by default; `emptyAuthSlot` → `6A 88`),
  `00200082` (records the verifier), and `00880000` (signs with the auth key after `beforeSign`; option
  `authSigningKey` for a counterfeit). `FakeCard` gains `bitcoinPublicKey: Buffer` (compressed).

- [ ] **Step 1: Write the failing tests** in `authentication-signer.test.ts` (with `fakeCard`):
  - `signs every digest after one PIN verify` — 3 faker digests → headers contain `00200082` once and `00880000` three
    times; each returned signature verifies against `card.bitcoinPublicKey`.
  - `announces each touch with its position` — `onAwaitingTouch` called with `(1,3)`, `(2,3)`, `(3,3)`.
  - `returns low-S signatures` — every `s ≤ SECP256K1_HALF_N`.
  - `refuses a signature from another key` — `authSigningKey: fakeScalar()` → rejects with
    `CARD_MESSAGES.bitcoinSignatureMismatch`, and stops after the first digest.
  - `zeroes the PIN buffer` — the buffer returned by `readPin` is all zero afterwards.
  - In `card-identity.test.ts`: `reads the compressed authentication key`, `refuses an empty authentication slot`.
  - In `card-policy.test.ts`: `refuses an authentication touch policy of off`, `accepts on and fixed`.
- [ ] **Step 2: Run** `yarn vitest run src/core/card` — expect FAIL.
- [ ] **Step 3: Implement**; update fakes so all existing tests still pass.
- [ ] **Step 4: Run** `yarn run check` — expect PASS.

### Task 5: YubiKey module — Bitcoin discovery, session and signing

**Files:**
- Modify: `src/core/yubikey/yubikey.types.ts`, `yubikey.module.ts`, `yubikey-discovery.ts`, `yubikey-session.ts`,
  `key-selection.ts`, `pin-signing.ts`, `yubikey.messages.ts` and tests

**Interfaces:**
- Selection generalised: `interface ChoosableYubiKey { available: true; readerName; serial; firmwareVersion; address: string | undefined }`;
  `SelectableYubiKey extends ChoosableYubiKey` with `address: Hex | undefined`; `selectYubiKey<K extends ChoosableYubiKey>`.
  `pickBySigner` and `assertUniqueIdentities` compare addresses lower-cased as strings (same result as
  `isAddressEqual` for hex addresses).
- Produces: `interface BitcoinYubiKey extends ChoosableYubiKey { readonly address: string; readonly publicKey: Buffer }`.
- `YubiKeyModule` gains:
  - `discoverBitcoin(oldFirmware: OldFirmwareRule, network: BitcoinNetwork): Promise<DiscoveredYubiKey<BitcoinYubiKey>[]>`
    — probes with `readBitcoinIdentity`, refuses with `bitcoinPolicyRefusal`, labels each key with `p2wpkhAddress`.
  - `withVerifiedBitcoinSession<T>(key: BitcoinYubiKey, access: SessionAccess, work: (transmit: Transmit, identity: BitcoinKeyIdentity) => Promise<T>): Promise<T>`
    — re-reads the identity in the session; serial or public key differing → `YUBIKEY_MESSAGES.keyChanged` (existing
    message used by `withVerifiedKeySession`).
  - `signDigestsWithPin(request: DigestSigningRequest): Promise<Buffer[]>`, `DigestSigningRequest { transmit; identity: BitcoinKeyIdentity; digests: readonly Buffer[]; io: PromptIo }`
    — `confirmPinTries`, masked PIN prompt, touch line `YUBIKEY_MESSAGES.touchRequestOf(index, total)` =
    `` `Touch the YubiKey to sign (${index} of ${total})` `` (plain `touchRequest` when `total === 1`).

- [ ] **Step 1: Write the failing tests:**
  - `yubikey-discovery.test.ts`: `lists a bitcoin key with its bc1q address`; `marks a card without a bitcoin key unavailable`
    (reason = `emptyBitcoinSlot`); `refuses a card whose authentication touch is off` (`refused: true`).
  - `yubikey-session.test.ts`: `refuses a bitcoin session when the auth key changed` (discover with one fake, open
    the session on another with the same serial) — `work` never runs.
  - `pin-signing.test.ts`: `shows touch n of N for each digest`; `asks yes on the last PIN try before signing digests`.
  - `key-selection.test.ts`: existing tests pass unchanged; `lists a bitcoin key by its bc1q address`.
- [ ] **Step 2: Run** `yarn vitest run src/core/yubikey` — expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `yarn run check` — expect PASS.

### Task 6: Configuration — the bitcoin section

**Files:**
- Modify: `src/core/config/config.types.ts`, `config.schemas.ts`, `config.constants.ts`, `config.messages.ts`,
  `config-loader.test.ts`; `src/testing/fake-config.ts`

**Interfaces:**
- `ConfigFile` gains `readonly bitcoin: BitcoinConfig`, `BitcoinConfig { readonly network: BitcoinNetwork; readonly esplora: Readonly<Record<BitcoinNetwork, string>> }`.
- Schema: `bitcoin: z.strictObject({ network: z.enum([...]).default('mainnet'), esplora: z.strictObject({ mainnet: serviceUrlSchema.default(DEFAULT_ESPLORA.mainnet), signet: serviceUrlSchema.default(DEFAULT_ESPLORA.signet) }).default({}) }).default({})`
  (adapt to zod 4's default semantics so an absent key gets the inner defaults); the final `transform` keeps `bitcoin`.
- `DEFAULT_ESPLORA` in `config.constants.ts` with the two Global Constraints URLs.

- [ ] **Step 1: Write the failing tests** in `config-loader.test.ts`: `defaults bitcoin to mainnet and mempool.space`
  (empty file); `reads a signet network and a custom esplora URL` (faker `fakeServiceUrl()`); `refuses an unknown
  bitcoin network` (`'testnet'`, boundary); `refuses an unknown key inside bitcoin`; `refuses an http esplora URL that is
  not loopback`.
- [ ] **Step 2: Run** `yarn vitest run src/core/config` — expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `yarn run check` — expect PASS.

### Task 7: Setup writes and checks both keys

**Files:**
- Modify: `src/modules/setup/setup.types.ts`, `card-writer.ts`, `setup-check.ts`, `setup-choices.ts`,
  `setup.service.ts`, `setup.command.ts`, `setup.module.ts`, `setup.messages.ts`, `setup.constants.ts` and their tests;
  `src/app.module.ts` (setup gets `config`); `src/testing/fake-setup-card.ts`, `fake-setup-plan.ts`, `setup-run.ts`

**Interfaces:**
- `KeySource` seed variant becomes `{ origin: SeedOrigin; keys: DerivedKeys }`; `releaseSecrets` destroys both.
- `WriteOutcome.publicKey` → `publicKeys: Readonly<Record<KeySlot, Buffer>>`.
- `writeKey` writes `C1` then `C3` attributes, then the signature key, then the authentication key (import both, or
  `generateKey` both); the whole key step stays one deferred, retried unit (`MAX_KEY_WRITE_ATTEMPTS`).
- `KeySettingStep` gains `'authFingerprint' | 'authGenerationTime' | 'authTouch'`; `keySettingWrites` writes both
  slots' fingerprint (same `createdAt`) and generation time, and `D6` and `D8` when `setTouchFixed`.
- `askSettings`: `setTouchFixed = !(signatureTouchPolicy === 'fixed' && authenticationTouchPolicy === 'fixed')`.
- `checkSetup(transmit, expected: { ethereum: Address; bitcoin: Buffer }, settings, origin)` — both public keys must
  match (`keyMismatch[origin]`); `firstSettingOff` also checks the auth touch; `policyGaps` uses the Bitcoin policy
  list (`evaluateCardPolicy` + auth touch).
- `SetupResult` gains `bitcoinAddress: string` (on `config.bitcoin.network`, loaded in the service before the
  session opens). The command prints both in the success box (`SETUP_MESSAGES.bitcoinAddressTitle` = `'Your Bitcoin address'`)
  and on stdout two lines: the Ethereum address, then the Bitcoin address.
- Seed text: `seedTitle` note says the phrase restores both the Ethereum and the Bitcoin wallet.

- [ ] **Step 1: Write the failing tests:**
  - `card-writer.test.ts`: `imports the bitcoin key into the authentication slot` — the setup fake records an import
    APDU whose header CRT is `A4 00` and whose key is the bitcoin key; `generates both keys on the card`;
    `writes C9, D0 and D8 for the authentication slot`; `retries the whole key step when the auth import fails once`.
  - `setup-check.test.ts`: `refuses when the authentication key is not the derived one`.
  - `setup.command.restore.test.ts`: `restores both addresses from one phrase` — restore `abandon … about` → stdout
    second line `bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu` (published vector, empty passphrase).
  - `setup.command.test.ts`: `prints the signet address when the config says signet` (starts with `tb1q`).
  - `setup-choices.test.ts`: `sets touch fixed when only the auth slot is not fixed`.
- [ ] **Step 2: Run** `yarn vitest run src/modules/setup` — expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `yarn run check` — expect PASS.

### Task 8: Shared HTTP request (moved down from Safe)

Both `safe/api` and `btc/api` need the bounded, no-redirect, timed request; AGENTS.md puts shared logic in the lowest
shared layer.

**Files:**
- Create: `src/shared/http/http-request.ts`, `http.constants.ts`, `http.messages.ts`, test `http-request.test.ts`
- Modify: `src/shared/http/http.types.ts`, `src/modules/safe/api/service-request.ts`, `api.constants.ts`,
  `api.messages.ts` and tests

**Interfaces:**
- Produces: `sendHttpRequest(http: HttpFetch, request: HttpTextRequest): Promise<HttpTextResponse>`;
  `HttpTextRequest { url; method: 'GET' | 'POST'; headers: Readonly<Record<string,string>>; body?: string }`;
  `HttpTextResponse { status: number; ok: boolean; text: string }`. Moves `REQUEST_TIMEOUT_MS`, `MAX_RESPONSE_BYTES`,
  `failureReason`, `collectChunks`, `readBody`, and the `unreachable`/`responseTooLarge` messages.
- `service-request.ts` keeps JSON, the bearer key, `errorDetail` and auth-status handling, calling `sendHttpRequest`.

- [ ] **Step 1: Move the existing transport tests** (`service-request.test.ts` cases for timeout, redirect, size
  limit, unreachable) into `http-request.test.ts` against `sendHttpRequest`; run — expect FAIL (module missing).
- [ ] **Step 2: Implement** by moving code, not rewriting it.
- [ ] **Step 3: Run** `yarn run check` — expect PASS with Safe behaviour and messages unchanged.

### Task 9: `modules/btc/tx` — amounts, destinations, spend plan, build, sign hashes, finalise

**Files:**
- Modify: `src/testing/testing.constants.ts` — ranks `modules/btc/tx` 5, `modules/btc/api` 6,
  `modules/btc/address|balance|send` 7, `modules/btc` 8; `GROUP_FOLDERS` and `PRIVATE_GROUPS` add `modules/btc`;
  `OPEN_LAYERS` adds `modules/btc/tx`, `modules/btc/api`
- Create in `src/modules/btc/tx/`: `tx.types.ts`, `tx.constants.ts`, `tx.schemas.ts`, `tx.messages.ts`,
  `amount.ts`, `destination.ts`, `spend-plan.ts`, `fee-warnings.ts`, `transaction.ts`, and a test per module
- Modify: `src/testing/faker.ts` (`fakeUnspentOutput(overrides?)`, `fakeSats(min?, max?)`, `fakeP2wpkhAddress(network)`,
  `fakeFeeRate()`)

**Interfaces (all pure, no terminal, no network):**
- `UnspentOutput { txid: string; vout: number; value: bigint; confirmed: boolean }`.
- `parseBtcAmount(text: string): bigint` (via `Decimal.decode` of btc-signer, refusing > 8 decimals, ≤ 0, > 21e6 BTC);
  `formatBtc(sats: bigint): string` (`Decimal.encode`, always 8 decimals).
- `outputScriptFor(address: string, network: BitcoinNetwork): Uint8Array` — `Address(btcNetworkOf(network)).decode`
  then `OutScript.encode`; other network → `BTC_TX_MESSAGES.wrongNetwork(network)`, malformed → `invalidAddress`.
- `planSpend(request: SpendRequest): SpendPlan`:
  `SpendRequest { outputs: readonly UnspentOutput[]; amount: bigint | 'max'; feeRate: number; recipientScript: Uint8Array; changeScript: Uint8Array }`,
  `SpendPlan { inputs: readonly UnspentOutput[]; recipientValue: bigint; changeValue: bigint | undefined; fee: bigint; vsize: number }`.
  Algorithm (not determined by the signature, so fixed here):
  ```text
  confirmed = outputs.filter(confirmed) sorted by value desc
  vsize(nIn, outScripts) = ceil(10.5 + 68*nIn + Σ(9 + script.length))
  fee(v) = ceil(v * feeRate) as bigint
  max:    inputs = all confirmed; value = Σ - fee(vsize(n, [recipient])); refuse if value < 294 (noFundsAfterFee)
  amount: add inputs largest-first until Σ ≥ amount + fee(vsize(n, [recipient, change]));
          change = Σ - amount - fee(with change); if change < 294: drop change, fee = Σ - amount
          (check Σ ≥ amount + fee(vsize(n,[recipient])) ); none enough → insufficientFunds(available, needed)
  ```
  Refuse `amount < 294` (`belowDust`), `feeRate` not finite or < 1 (`feeRateTooLow`).
- `feeWarnings(plan: SpendPlan, estimates: FeeEstimates): readonly string[]` — `FEE_SHARE_WARNING_PERCENT = 10n`
  (fee × 100 > recipientValue × 10) and `FEE_RATE_WARNING_FACTOR = 2` (rate > 2 × fastest estimate).
  `FeeEstimates = Readonly<Record<string, number>>` (Esplora: block target → sat/vB).
- `buildTransaction(plan, recipientScript, publicKey: Buffer): Transaction` — version 2, each input
  `{ txid, index: vout, witnessUtxo: { script: p2wpkhScript(publicKey), amount: value }, sequence: RBF_SEQUENCE }`
  (`RBF_SEQUENCE = 0xfffffffd`), recipient output, then change to `p2wpkhScript(publicKey)` if any.
- `inputDigests(tx: Transaction, plan: SpendPlan, publicKey: Buffer): Buffer[]` —
  `tx.preimageWitnessV0(i, p2pkh(compressed).script, SigHash.ALL, value)` per input.
- `finalizeTransaction(tx, plan, publicKey, signatures: readonly Buffer[]): SignedTransaction` — DER-encode each compact
  signature, append `SigHash.ALL`, `updateInput(i, { partialSig: [[publicKey, sig]] })`, `finalizeIdx(i)`; then
  require `tx.fee === plan.fee` and `tx.vsize ≤ plan.vsize` (else `BTC_TX_MESSAGES.feeMismatch`).
  `SignedTransaction { hex: string; txid: string; fee: bigint; vsize: number }`.

- [ ] **Step 1: Write the failing tests:**
  - `amount.test.ts`: `parses 0.015 to 1500000n`; `refuses 9 decimals` (`0.000000001`); `refuses 0`, `-1`, `1e3`,
    `21000000.00000001`; `round-trips faker sats through formatBtc`.
  - `destination.test.ts`: `accepts p2wpkh, p2tr, p2pkh and p2sh mainnet addresses` (generated from faker keys with
    btc-signer payments); `refuses a tb1q address on mainnet` and `a bc1q address on signet`; `refuses a bech32 with one
    character changed`.
  - `spend-plan.test.ts`: `picks the largest confirmed outputs first`; `never spends unconfirmed outputs`;
    `adds change when it is at least 294 sat`; `folds change under 294 sat into the fee`;
    `max spends everything confirmed with no change`; `max refuses when the fee eats it`;
    `reports insufficient funds with available and needed`; `refuses an amount of 293 sat` (boundary);
    `refuses a fee rate of 0 and NaN`.
  - `fee-warnings.test.ts`: `warns when the fee is over 10% of the amount`; `warns when the rate is over twice the
    fastest estimate`; `is silent for a normal fee`.
  - `transaction.test.ts`: `matches btc-signer's own signing` — with a faker private key, build via
    `buildTransaction` + `inputDigests`, sign each digest with `secp256k1.sign(d, key, { prehash: false })` (low-S,
    RFC 6979), `finalizeTransaction`; compare `hex` with the same transaction signed by `tx.sign(key)` + `tx.finalize()`
    — identical. `signals RBF on every input`; `refuses signatures from another key` (finalise throws);
    `refuses when the fee differs from the plan` (tampered plan fee).
- [ ] **Step 2: Run** `yarn vitest run src/modules/btc/tx` — expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `yarn run check` — expect PASS (layer test included).

### Task 10: `modules/btc/api` — Esplora client

**Files:**
- Create in `src/modules/btc/api/`: `api.types.ts`, `api.constants.ts`, `api.schemas.ts`, `api.messages.ts`,
  `esplora.ts`, `esplora.test.ts`
- Modify: `src/testing/fake-http.ts` if it needs a text (non-JSON) answer helper; `src/testing/faker.ts`
  (`fakeTxid()`)

**Interfaces:**
- `EsploraDependencies { http: HttpFetch; baseUrl: string }`.
- `fetchUnspentOutputs(deps, address: string): Promise<UnspentOutput[]>` — GET `/address/{address}/utxo`; schema maps
  `{ txid, vout, value, status: { confirmed } }` to `UnspentOutput` (`value` an integer ≥ 0 → `bigint`; txid 64 hex).
- `fetchFeeEstimates(deps): Promise<FeeEstimates>` — GET `/fee-estimates`; record of positive finite numbers;
  `ESPLORA_TARGET_BLOCKS = '3'` must be present.
- `broadcastTransaction(deps, signed: SignedTransaction): Promise<string>` — POST `/tx`, `content-type: text/plain`,
  body `signed.hex`; the answer must be 64 hex equal to `signed.txid`, else `BTC_API_MESSAGES.txidMismatch(ours, theirs)`;
  a non-2xx shows the server's text (cut to `MAX_ERROR_DETAIL_LENGTH`).

- [ ] **Step 1: Write the failing tests** (fake HTTP): `maps utxos with confirmation status`; `refuses a utxo with a
  negative or fractional value`; `refuses fee estimates without the 3-block target`; `posts the hex as text`;
  `refuses a broadcast answering another txid`; `shows the server's reason on 400`.
- [ ] **Step 2: Run** `yarn vitest run src/modules/btc/api` — expect FAIL.
- [ ] **Step 3: Implement** on `sendHttpRequest` (Task 8).
- [ ] **Step 4: Run** `yarn run check` — expect PASS.

### Task 11: The `btc` group and `ykwallet btc address`

**Files:**
- Create: `src/modules/btc/btc.module.ts`, `btc.route.ts`, `btc.types.ts`, `btc.messages.ts`, `btc.route.test.ts`
- Create: `src/modules/btc/address/` with `address.module.ts`, `.route.ts`, `.command.ts`, `.service.ts`, `.schemas.ts`,
  `.types.ts`, `.constants.ts`, `.messages.ts`, `address.command.test.ts`
- Modify: `src/app.module.ts`, `src/app.route.ts`, `src/app.types.ts` (register `btc` after `safe`)

**Interfaces:**
- `createBtcModule(deps: BtcModuleDependencies): BtcModule` with `{ address, balance, send }` (balance/send added in
  Tasks 12–13; register each as it lands). `BtcModuleDependencies extends CommandIo { yubiKey; config; http; random }`.
- `createBtcRoute(btc): GroupRoute` — names `['btc']`, summary `'Receive and send bitcoin with a YubiKey'`.
- `btc address`: no arguments. Service: load config (network), `discoverBitcoin('refuse', network)`, `select`,
  `withVerifiedBitcoinSession` with `BITCOIN_SIGN_COMMANDS`, `signDigestsWithPin` over one 32-byte random challenge,
  return the address. First stderr line names the network (`BTC_MESSAGES.network(network)`). stdout: the address.

- [ ] **Step 1: Write the failing tests** (`address.command.test.ts`, fake card + fake config):
  `prints the bc1q address after the challenge signs` (stdout = `p2wpkhAddress(card.bitcoinPublicKey,'mainnet')`);
  `prints tb1q on signet`; `refuses a card without a bitcoin key` (exit 1, `emptyBitcoinSlot`); `refuses arguments`;
  `never sends PSO:CDS or any write` (headers ⊆ `BITCOIN_SIGN_COMMANDS`). `btc.route.test.ts`:
  `ykwallet btc --help lists address`; `unknown btc word points to ykwallet btc --help`.
- [ ] **Step 2: Run** `yarn vitest run src/modules/btc src/app` — expect FAIL.
- [ ] **Step 3: Implement**, mirroring `modules/address` and `modules/safe`.
- [ ] **Step 4: Run** `yarn run check` — expect PASS.

### Task 12: `ykwallet btc balance`

**Files:**
- Create: `src/modules/btc/balance/` (standard split) with `balance.command.test.ts`
- Modify: `btc.module.ts`, `btc.route.ts`, `btc.types.ts`

**Interfaces:**
- Route `mode: MODE.ONLINE`, no arguments. Service: config, `discoverBitcoin('refuse', network)`, `select` (no PIN, no
  session beyond discovery), `fetchUnspentOutputs`. Returns `BalanceReport { address; confirmed: bigint; unconfirmed: bigint; outputs: readonly UnspentOutput[] }`.
- First stderr line names the network. Command prints to stdout: the address, `Balance  <confirmed> BTC  (<unconfirmed> unconfirmed)`, then one line per
  output `<amount>  <txid>:<vout>  [unconfirmed]`, largest first. Labels in `balance.messages.ts`
  ("unspent outputs", never "coins").

- [ ] **Step 1: Write the failing tests:** `sums confirmed and unconfirmed separately`; `lists outputs largest first
  with their outpoint`; `says no unspent outputs for an empty address`; `is refused offline` (via the CLI mode guard);
  `queries the esplora URL of the configured network` (fake HTTP records the URL).
- [ ] **Step 2: Run** `yarn vitest run src/modules/btc/balance` — expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `yarn run check` — expect PASS.

### Task 13: `ykwallet btc send`

**Files:**
- Create: `src/modules/btc/send/` (standard split) with `send.command.test.ts`, `send.command.failures.test.ts`
- Modify: `btc.module.ts`, `btc.route.ts`, `btc.types.ts`

**Interfaces:**
- Route `mode: MODE.ONLINE`. Schema: positionals `<address> <amount|max>` (exactly two), option `--fee-rate <sat/vB>`
  (a decimal number ≥ 1). Address validated with `outputScriptFor` on the
  configured network inside the service (the network comes from config).
- Service flow: config → `outputScriptFor` → discover/select key → `fetchUnspentOutputs` + `fetchFeeEstimates` →
  `planSpend` (fee rate = option or estimate `'3'`) → confirm screen on stderr (network; `To` full address and amount;
  `Fee` sat and sat/vB; `Change` or "none"; `Inputs` n = touches; every `feeWarnings` line in warning colour) →
  `isAnsweredYes(…, false, io)` (default No) → `withVerifiedBitcoinSession` → `buildTransaction` → `inputDigests` →
  `signDigestsWithPin` → `finalizeTransaction` → `broadcastTransaction` → stdout: txid.
- The confirm screen is drawn from the `SpendPlan` that `buildTransaction` consumes; `finalizeTransaction` re-checks
  the fee against it.

- [ ] **Step 1: Write the failing tests** (fake card, fake HTTP, fake terminal):
  - `sends and prints the txid` — the broadcast body decodes (btc-signer `Transaction.fromRaw`) to one input per
    selected output, the recipient script and amount, and every witness verifies.
  - `asks one PIN and one touch per input` — headers: one `00200082`, n × `00880000`.
  - `shows the fee warning before the PIN` (fake estimates make the rate 3× the fastest).
  - `does nothing on No` — no `00200082`, no POST.
  - `refuses a destination of the other network before any request` — fake HTTP saw no request.
  - `max sends everything with no change output`.
  - `uses --fee-rate over the estimate`; `refuses --fee-rate 0`; `refuses a third positional`.
  - `stops when the broadcast answers another txid`.
- [ ] **Step 2: Run** `yarn vitest run src/modules/btc/send` — expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `yarn run check` — expect PASS.

### Task 14: Docs, then commit and push

**Files:**
- Create: `docs/btc.md` — commands; the one-address model and its privacy cost; why every input needs a touch;
  networks and the `bitcoin` config section; RBF signalled, `bump` on the roadmap; the server trust model.
- Modify: `README.md` (commands table, highlights), `docs/architecture.md` (tree, layers diagram, `modules/btc`),
  `docs/setup.md` (both keys, one phrase, existing cards rerun setup, OpenPGP reset wipes other OpenPGP uses, PIV
  untouched), `docs/services.md` (Esplora), `SECURITY.md` (authentication slot policy, PW1 mode 82 and why the PIN is
  verified per command), `docs/roadmap.md` (unchanged unless something moved).
- No exact versions or thresholds in prose: point to `package.json` and the constants files.

- [ ] **Step 1: Write the docs.**
- [ ] **Step 2: Run** `yarn run check` — expect PASS.
- [ ] **Step 3: Invoke the `cop` skill** to split, sign and commit everything (spec, roadmap, plan and code) and push.
