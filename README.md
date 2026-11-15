# YubiKey Safe Signer

[![CI](https://github.com/PooyaRaki/yubikey-safe-signer/actions/workflows/ci.yml/badge.svg)](https://github.com/PooyaRaki/yubikey-safe-signer/actions/workflows/ci.yml)
[![License: PolyForm Noncommercial 1.0.0](https://img.shields.io/badge/license-PolyForm%20Noncommercial%201.0.0-blue)](LICENSE.md)
[![Node.js 26.13.1](https://img.shields.io/badge/node.js-26.13.1-green?logo=nodedotjs)](https://nodejs.org)
[![Yarn 4.18.1](https://img.shields.io/badge/yarn-4.18.1-blue?logo=yarn)](https://yarnpkg.com)

Sign [Safe](https://safe.global) multisig transactions with the OpenPGP signature key of a YubiKey, offline, from the
command line.

The tool takes a Safe transaction as JSON, validates it, computes the EIP-712 `safeTxHash` itself, shows you what the
transaction does, and then asks the YubiKey (over PC/SC) for a signature. The result is a 65-byte owner signature
(`r‖s‖v`, with `v` = 27 or 28) that Safe accepts.

## Highlights

- 🔌 **Offline by design.** The tool never uses the network.
- 🧮 **Computes the hash itself.** The `safeTxHash` is derived from the transaction fields, and an optional
  `safeTxHash` in the JSON must match it.
- 🔍 **Shows what you sign.** ERC-20 transfers and approvals, Safe configuration changes and MultiSend batches are
  decoded, with warnings for risky calls.
- 🛡️ **Enforces a card policy.** Signing is refused on a card that breaks the
  [card policy](SECURITY.md#card-policy), unless you pass `--i-accept-insecure-card`. A blocked user PIN is always
  refused.
- 🔒 **Read-only signing.** `yarn sign` never writes to the card. Only `yarn setup`, a separate command, puts a new key on
  a YubiKey.

See [SECURITY.md](SECURITY.md) for the threat model and the card settings the tool requires.

## Contents

- 📋 [Requirements](#requirements)
- 📦 [Install](#install)
- 🔑 [Set up a YubiKey](#set-up-a-yubikey)
- ✍️ [Sign a transaction](#sign-a-transaction)
- 🧾 [The transaction JSON](#the-transaction-json)
- 🛠️ [Development](#development)
- ⚖️ [License](#license)

## Requirements

- [Node.js](https://nodejs.org) 26.13.1 or later (it runs the TypeScript sources directly, with no build step).
- [Yarn](https://yarnpkg.com) 4.18.1, through Corepack: `npm install --global corepack && corepack enable`.
- A YubiKey with firmware 5.7 or later. To sign, it needs a secp256k1 key in the OpenPGP signature slot. If it has none,
  `yarn setup` creates one (see [Set up a YubiKey](#set-up-a-yubikey)).
- `pcscd` running. On Debian/Ubuntu: `sudo apt install pcscd`, then `sudo systemctl enable --now pcscd.socket`.
- To build the native `@pokusew/pcsclite` addon: a C/C++ toolchain (`make`, `g++`, `python3`) and the pcsc-lite
  development headers. On Debian/Ubuntu: `sudo apt install build-essential python3 libpcsclite-dev`.

## Install

```sh
yarn install --immutable
```

`.yarnrc.yml` already sets `enableImmutableInstalls`, exact versions and a 7-day `npmMinimalAgeGate`, so a plain
`yarn install` also refuses to change the lockfile. `@pokusew/pcsclite` is the only dependency allowed to run an
install script (`dependenciesMeta` in `package.json`); that script builds its native addon.

## Set up a YubiKey

```sh
yarn setup
```

`yarn setup` puts a new secp256k1 signing key on a YubiKey and turns on the card settings `yarn sign` needs. You choose
where the key is created:

| Option                  | Backup                                                                                     | Trade-off                                                                                          |
| ----------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| **1. On this computer** | A 24-word seed phrase on paper. You can restore the same owner key if the YubiKey is lost. | Anyone who gets the words can sign without the YubiKey.                                            |
| **2. On the YubiKey**   | None. The key never leaves the card.                                                       | If the YubiKey is lost, this Safe owner is gone, and the other owners of the Safe must replace it. |

> [!WARNING]
> Unlike `yarn sign`, `yarn setup` **writes to the card**. Read [Seed-backed keys](SECURITY.md#seed-backed-keys) in
> SECURITY.md first, and do not use it for a real key until you have run the
> [hardware checklist](docs/setup-hardware-checklist.md) on a spare YubiKey.

Run it on a clean, offline machine, in an interactive terminal (it refuses if stdin is not a TTY). It takes no
arguments.

### Walkthrough

1. **Pick a card.** It lists the connected YubiKeys, reading them only. A card with an empty signature slot is listed
   as `empty signature slot`. Pick one by number, or confirm the only one with `y`.
2. **Check the card.** It opens an exclusive session to that card and checks the serial again. It refuses firmware
   older than 5.7 and a blocked admin PIN.
3. **Confirm an overwrite.** If the slot already holds a key, it shows that key's address and warns that setup destroys
   it for good, and that a Safe with that address as an owner loses this YubiKey as a signer. Type `overwrite` to go
   on; any other answer aborts with nothing written.
4. **Choose where to create the key.** `1` on this computer (a seed you can back up) or `2` on the YubiKey (no backup).
   There is no default; any other answer asks again.
5. **Choose the card settings.** It asks `y/N` about each card setting that is not already on, and lists the others as
   "already on". The three settings are PIN hashing (KDF), touch `fixed` for every signature (it cannot be turned off
   without deleting the key), and a PIN valid for one signature. Nothing is written yet.
6. **Enter the PINs.** It shows how many admin PIN tries are left (with one left, type `yes` to go on) and asks for the
   admin PIN. It asks `Set a new admin PIN? (Y/n)`; if the one you typed is the default or you turned on the KDF, a
   new admin PIN (8 to 127 bytes, typed twice, not `12345678`) is required and not asked. It asks
   `Set a new user PIN? (Y/n)`; with the KDF on, a new user PIN (6 to 127 bytes, typed twice, not `123456`) is required
   and not asked. The old user PIN is not needed. If an entry is refused (wrong length, the two entries differ, a
   factory PIN), setup says why and asks `Try again? (Y/n)`; after 3 refused attempts it stops with an error. A wrong
   admin PIN is only found by the card, in step 9.
7. **Add a passphrase (option 1 only).** It asks `Add a passphrase? (y/N)`. A passphrase is never stored, not even on
   the card: with it, the 24 words alone are useless, and if you forget it the backup is worthless. Keep it apart from
   the paper. It must be printable ASCII, 1 to 256 bytes, typed twice. A refused passphrase can be typed again, as
   with the PINs.
8. **Back up or confirm.**
   - With option 1, it generates the key in memory and shows the 24 words in a grid. Write them on paper, in order.
     Never type them into a computer or photograph them. Type `done` when they are on paper (any other answer asks
     again). The screen and scrollback are then cleared.
   - With option 2, there are no words and no passphrase. It asks
     `Generate the key on the YubiKey? It cannot be backed up. (y/N)` instead, and any answer but `y` aborts.

   Until this point, nothing has been written to the card.
9. **Write the card.** It names each step on stderr ("Importing the key…" or "Generating the key on the YubiKey…"). If
   the import or generation fails, it asks `Retry the import? (y/N)` or `Retry the key generation? (y/N)`. If you
   decline an import retry, no key was written: destroy the paper. If you decline a generation retry, setup says the
   generation did not finish; the card may hold no key or a new one, so run setup again before using it. It then
   reads the public key back and checks that it matches the key it put there.
10. **Get the address.** It prints the checksummed Ethereum address to stdout. ✅ Add that address as an owner of your
    Safe.

With option 1, keep the paper (and the passphrase, apart from it) somewhere safe: anyone who has the words and the
passphrase can sign as this owner without the YubiKey. If you declined a setting `yarn sign` requires, setup says so,
and `yarn sign` refuses the card until you turn it on (see [Card policy](SECURITY.md#card-policy)).

### Output and exit codes

Only the address goes to stdout; prompts and errors go to stderr, so `yarn setup > address.txt` works. The exit codes
are the same as for [`yarn sign`](#exit-codes): `0` on success, `1` on any error, and `129`, `130` and `143` for SIGHUP,
Ctrl+C/Ctrl+D or SIGINT, and SIGTERM.

### When a later step fails

If the key is on the card but a later step (the fingerprint, the generation time, the touch policy or the PIN setting)
failed, or a setting you chose reads back off, setup prints:

1. the address,
2. reminders of what `yarn sign` still refuses,
3. one `Error:` line naming the step,

and exits with code `1`. After a failed fingerprint or generation time, the touch and PIN-once writes were not
attempted.

- **Touch or PIN setting off:** caught by the card policy, so `yarn sign` refuses the card until you fix it with `gpg` or
  `ykman`.
- **Fingerprint failed:** this does not stop `yarn sign`, which reads the key itself, but `gpg` and `ykman` show the slot
  as empty (or, if setup replaced a key, with that key's old fingerprint). Running `yarn setup` again makes a new key
  and a new address.
- **Generation time failed:** cosmetic only.

### Setup errors

If setup stops with an error, look it up in the [setup FAQ](docs/setup-faq.md). It covers the common ones, such as
`SCardEstablishContext error: Access denied.(0x8010006a)` when running over SSH or a remote session.

### Interrupting setup

A Ctrl+C (or SIGTERM, SIGHUP) while the key is being imported or generated is held back until that step is done. Setup
then exits with `130` (`143`, `129`) and prints no address. The new key is on the card: `yarn sign` lists the card with
its address. With option 1, you can also get the address from the paper. With option 2, the old key is gone, so check
`yarn sign`'s list before you rely on the card.

## Sign a transaction

```sh
yarn sign '<safe-tx-json>' [--signer 0x<address>] [--i-accept-insecure-card]
```

Pass the transaction JSON itself as the first argument, in single quotes so the shell leaves it alone:

```sh
yarn sign '{"safeAddress":"0x…","chainId":11155111,…}' --signer 0x<address>
```

The JSON may span several lines inside the quotes. If you have it saved, `yarn sign "$(cat tx.json)"` also works.

Run it in an interactive terminal; it refuses to run if stdin is not a TTY.

### Walkthrough

1. **Validate.** It validates the JSON and computes the `safeTxHash`. If the JSON has a `safeTxHash`, it must match.
2. **Pick a card.** It lists the connected YubiKeys (serial, firmware, signer address), reading them only. Pick one by
   number, or confirm the only one with `y`. With `--signer`, exactly one key must have that address.
3. **Check the card.** It opens an exclusive session to that card and checks that the serial and address are unchanged.
   It then applies the [card policy](SECURITY.md#card-policy). A blocked user PIN is refused here, even with
   `--i-accept-insecure-card`; unblock it with the reset code or admin PIN first.
4. **Review.** It shows the decoded transaction, the `safeTxHash`, the signer and any warnings. Type `sign` to go on;
   any other answer aborts.
5. **Sign.** It shows how many PIN tries are left; with one left, type `yes` to go on. Enter the user PIN (PW1), then
   touch the YubiKey. 👆

Only the signature goes to stdout (`0x` followed by 130 hex digits). Prompts, the transaction details and errors go to
stderr, so `yarn sign '<safe-tx-json>' > signature.txt` works.

> [!TIP]
> If the tool reports that no YubiKey was found and GnuPG is running, run `gpgconf --kill scdaemon`: scdaemon holds the
> card.

### Options

| Option                     | Meaning                                                                                                                                      |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `'<safe-tx-json>'`         | The transaction as JSON text (required, exactly one).                                                                                        |
| `--signer 0x<address>`     | Use the YubiKey whose signature key has this address, instead of asking. The address must be all lower case or have a valid EIP-55 checksum. |
| `--i-accept-insecure-card` | Sign even if the card breaks the card policy, with a loud warning. ⚠️ Not recommended.                                                       |

### Exit codes

| Code  | Meaning                                                                                                                                                                                       |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `0`   | Signed. The signature is on stdout.                                                                                                                                                           |
| `1`   | Any error or refusal, including invalid arguments or transaction JSON, hash mismatch, card policy violation, a wrong PIN, or an answer other than `sign`. One `Error: …` line goes to stderr. |
| `129` | SIGHUP (the terminal went away).                                                                                                                                                              |
| `130` | Cancelled with Ctrl+C or Ctrl+D at a prompt, or SIGINT. A cancelled prompt prints `… cancelled` (for example `PIN entry cancelled`), without the `Error:` prefix.                             |
| `143` | SIGTERM.                                                                                                                                                                                      |

On SIGINT, SIGTERM or SIGHUP during the card session, the tool resets the card and then exits. It always restores the
terminal. If stdin closes or fails while a prompt waits for input, the tool fails with `Error: Terminal input closed`
(exit code `1`) and resets the card.

## The transaction JSON

```json
{
  "safeAddress": "0x5afe5afE5afE5afE5afE5aFe5aFe5Afe5Afe5AfE",
  "chainId": 11155111,
  "safeVersion": "1.4.1",
  "to": "0x70CE070ce070cE070ce070CE070Ce070CE070Ce0",
  "value": "0",
  "data": "0xa9059cbb000000000000000000000000beefbeefbeefbeefbeefbeefbeefbeefbeefbeef00000000000000000000000000000000000000000000000000000000000003e8",
  "operation": 0,
  "safeTxGas": "0",
  "baseGas": "0",
  "gasPrice": "0",
  "gasToken": "0x0000000000000000000000000000000000000000",
  "refundReceiver": "0x0000000000000000000000000000000000000000",
  "nonce": "7",
  "safeTxHash": "0x4d87765992c542ac1080d386f1f06d257462f2e7a6c3bcd1065c02cb40a238a4"
}
```

The addresses above are fake. The example is an ERC-20 `transfer` of 1000 units on Sepolia.

### Fields

| Field                                                | Format                                                                               |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `safeAddress`                                        | The Safe.                                                                            |
| `chainId`                                            | JSON number.                                                                         |
| `safeVersion`                                        | `1.3.0`, `1.4.1` or `1.5.0`. Older Safes use another EIP-712 domain and are refused. |
| `to`, `gasToken`, `refundReceiver`                   | Addresses, all lower case or with a valid EIP-55 checksum.                           |
| `value`, `safeTxGas`, `baseGas`, `gasPrice`, `nonce` | Decimal strings (no sign, exponent or leading zero), up to 2^256 − 1.                |
| `data`                                               | `0x`-prefixed hex, `0x` for none.                                                    |
| `operation`                                          | `0` (CALL) or `1` (DELEGATECALL).                                                    |
| `safeTxHash`                                         | Optional. If present, it must equal the hash the tool computes.                      |

The JSON must be at most 1 MiB. Unknown keys and repeated keys are refused.

### Where to get the values

The transaction fields (`to` to `nonce`) and `safeTxHash` have the same names and values as in the Safe Transaction
Service API response for a multisig transaction and in the transaction details in Safe{Wallet}. `safeAddress` is the
API's `safe` field, `chainId` is the network, and `safeVersion` is the Safe's version, shown in Safe{Wallet} under
Settings.

The tool never uses the network, so get these values on another machine and copy them over. When copying from the API,
write numbers as decimal strings, write a `null` `data` as `"0x"`, and leave out the other fields.

> [!TIP]
> Include `safeTxHash`. The tool then refuses to sign if any field was copied wrong.

### What gets decoded

The tool decodes:

- ERC-20 `transfer`, `approve` and `transferFrom`;
- Safe owner, threshold, module, guard, module guard (Safe 1.5.0) and fallback-handler changes;
- one level of MultiSend. A MultiSend inner transaction to `0x0` is shown as a call to the Safe itself, because the
  canonical MultiSend contracts (1.4.1 and later) send it there.

⚠️ It warns about DELEGATECALL, calls to the Safe itself, configuration changes, unlimited approvals, gas refunds and
calldata it cannot decode.

## Development

| Command          | What it does                                                                                                                        |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `yarn test`      | Unit tests with Vitest (no hardware needed).                                                                                        |
| `yarn run check` | Biome (`all` preset, warnings are errors), `tsc` strict, and the tests with coverage (at least 99% of lines and 100% of functions). |
| `yarn run fix`   | Applies Biome's safe fixes.                                                                                                         |
| `yarn run audit` | Fails on a known high or critical vulnerability in a dependency.                                                                    |

Node runs the `.ts` files itself (type stripping), and the `#src/*` import alias is a Node subpath import
(`imports` in `package.json`), so there is no build step and no path-mapping tool. Vitest compiles the `.ts` files
itself and resolves the same `#src/*` imports; [vitest.config.ts](vitest.config.ts) holds its settings.

`src/bin/sign.ts` and `src/bin/setup.ts` only connect the real process streams and the native pcsclite binding to
`runSignCommand` in `src/features/sign/sign-command.ts` and `runSetupCommand` in
`src/features/setup/setup-command.ts`. No test imports them, so they are not in the coverage report. Everything else
is tested with fakes. [docs/architecture.md](docs/architecture.md) explains how `src/` is organized.

🤖 CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs on every push: typecheck, Biome, `yarn npm audit`, the
tests with coverage (the Codecov upload is disabled for now) and a Trivy scan. Dependabot proposes dependency and
GitHub Actions updates weekly.

Contributors (human or agent) follow the rules in [AGENTS.md](AGENTS.md).

## License

[PolyForm Noncommercial 1.0.0](LICENSE.md). You may use, study, change and share this tool, and fork it, for any
noncommercial purpose. Selling it or using it commercially is not allowed. This is a source-available license, not an
OSI-approved open source license.

## Trademarks

YubiKey is a trademark of Yubico AB. Safe is a trademark of Safe Ecosystem Foundation. This project is independent and
is not affiliated with, endorsed by or sponsored by either.
