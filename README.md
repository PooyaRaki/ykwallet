# ykwallet

[![CI](https://github.com/PooyaRaki/ykwallet/actions/workflows/ci.yml/badge.svg)](https://github.com/PooyaRaki/ykwallet/actions/workflows/ci.yml)
[![codecov](https://codecov.io/gh/PooyaRaki/ykwallet/graph/badge.svg)](https://codecov.io/gh/PooyaRaki/ykwallet)
[![License: AGPL-3.0-only](https://img.shields.io/badge/license-AGPL--3.0--only-blue)](LICENSE)
[![Node.js](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FPooyaRaki%2Fykwallet%2Fmain%2Fpackage.json&query=%24.engines.node&label=node&color=green&logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![Yarn](https://img.shields.io/badge/dynamic/regex?url=https%3A%2F%2Fraw.githubusercontent.com%2FPooyaRaki%2Fykwallet%2Fmain%2Fpackage.json&search=%22packageManager%22%3A%20%22yarn%40(%5B%5E%2B%22%5D%2B)&replace=%241&label=yarn&color=blue&logo=yarn&logoColor=white)](https://yarnpkg.com)

A command-line wallet that keeps its keys on a YubiKey. `ykwallet` sets up two secp256k1 keys on the YubiKey's OpenPGP
card, created there or restored from one seed phrase: an Ethereum key and a Bitcoin key. It proves which addresses they
hold, and has the card sign over PC/SC.

Signing is organized by what you sign, one command group each: `ykwallet safe` for [Safe](https://safe.global) multisig
transactions, and `ykwallet btc` to receive and send bitcoin.

> ⚠️ **ykwallet is in beta.** Read the [Disclaimer](DISCLAIMER.md).

## Commands

| Command                       | Does                                                                       |
| ----------------------------- | -------------------------------------------------------------------------- |
| `ykwallet setup`              | Creates or restores the key on a YubiKey and sets its PINs                 |
| `ykwallet address`            | Proves both keys, then prints the Ethereum and Bitcoin addresses           |
| `ykwallet config`             | Stores the API key, or unblocks the user PIN with the admin PIN            |
| `ykwallet update`             | Installs the latest release, once you say yes                              |
| `ykwallet completion install` | Sets up Tab completion for zsh or bash                                     |
| `ykwallet safe sign`          | Signs a Safe transaction, given as JSON, built in the terminal, or fetched |
| `ykwallet safe fetch`         | Fetches a pending Safe transaction as JSON                                 |
| `ykwallet safe push`          | Adds a signature to a pending Safe transaction                             |
| `ykwallet btc balance`        | Prints the Bitcoin balance and unspent outputs                             |
| `ykwallet btc send`           | Sends bitcoin, signed on the card, one touch per input                     |

`-h`/`--help` works at every level (`ykwallet --help`, `ykwallet safe --help`, `ykwallet safe sign --help`) and
anywhere in a command, before or after its arguments. `ykwallet --version` prints the version.

## Highlights

The key and the card, for every command:

- 🔑 **The PIN comes first.** Every command that uses a YubiKey starts with its user PIN, so nobody holding your key can use
  `ykwallet` to see its addresses or start anything without it. `ykwallet safe sign` and `ykwallet btc send` ask for it again after you
  confirm, because it is never kept. Only `ykwallet setup` and `ykwallet config unblock-pin` work without it, with the
  admin PIN.
- 🔒 **Signing cannot change your keys.** Only `ykwallet setup` writes keys and card settings, and only it and
  `ykwallet config unblock-pin` set a PIN. Saving the
  configuration, such as a service URL `ykwallet safe sign` asked for, writes one thing: the key that encrypts it.
- 🛡️ **Enforces a [card policy](SECURITY.md#card-policy).** Checked once, right after the cards are found: signing and
  `ykwallet address` never offer a card that breaks it or has a blocked user or admin PIN. Only firmware older than 5.7
  can be let through, by `ykwallet safe sign --i-accept-old-firmware`.
- 🪪 **Proven addresses.** `ykwallet address` prints the Ethereum and the Bitcoin address only after each key signs a
  random challenge, behind the user PIN, so a device cannot report an address whose key it does not hold.
- 🔌 **Network only when a command needs it.** `ykwallet setup` and `ykwallet address` never use it, nor does signing a
  transaction you give as JSON or build in the terminal, unless you push the signature or have set a Queue Service,
  which is asked whether you already signed it. See [network services](docs/services.md).
- 🔐 **An encrypted configuration.** The settings are encrypted with a key kept on your YubiKey behind its user PIN, so
  the service URLs in them cannot be read or changed without the card, and the API key can be stored there. A plain
  file is refused. Each YubiKey has its own, so you can use several. A lost or wiped card loses the configuration. See
  [the encrypted configuration](docs/services.md#the-encrypted-configuration).

Bitcoin, with `ykwallet btc` ([Bitcoin](docs/btc.md)):

- ₿ **One seed, both chains.** The same 24 words restore the Ethereum key and the native SegWit Bitcoin key (BIP-84),
  in ykwallet or any standard wallet.
- 🧾 **Shows what you sign.** `ykwallet btc send` shows the recipient, amount, fee and change, warns about an unusual fee,
  and signs only on `y`; the fee is checked again on the signed transaction. Only confirmed outputs are spent, and
  every send signals Replace-By-Fee.

Safe transactions, with `ykwallet safe`:

- 🧮 **Computes the hash itself.** `ykwallet safe sign` computes the EIP-712 `safeTxHash` and signs it; a `safeTxHash`
  given in the JSON must match. The result is a 65-byte owner signature (`r‖s‖v`) that Safe accepts.
- 🔍 **Shows what you sign.** Decodes ERC-20 calls, Safe configuration changes and MultiSend batches, and warns about
  risky calls. Refuses any DELEGATECALL except a MultiSend batch to a published Safe MultiSend contract.
- 🌐 **Works with or without the Safe services.** Give the transaction as JSON or build it in the terminal, field by
  field or in a form, without the network unless a Queue Service is set. Or `ykwallet safe sign <safeTxHash>` fetches
  the pending transaction from the Safe Transaction Service, and the signature can go straight to the Safe Queue
  Service.

## Language

ykwallet speaks English, German, Spanish and French, and follows the language of your system: the first of `LC_ALL`,
`LC_MESSAGES` and `LANG` that is set. To always use one language, put it in the
[language file](docs/services.md#the-language). To choose it for one command:
`YKWALLET_LANGUAGE=de ykwallet --help`. The words you type to confirm (`sign`, `overwrite`, `done`, `yes`, `y`/`n`) are
the same in every language. The guides and Tab completion are in English.

## Requirements

- Node.js at the version `engines.node` in [package.json](package.json) names, or later. The tool reaches the card
  through `node:ffi`, which Node still marks experimental, so a later Node release may break it. On an older Node,
  `ykwallet` refuses to run and says which version it needs.
- A YubiKey with firmware 5.7+.
- The system smart card (PC/SC) service, which the tool calls through `node:ffi`; no compiler is needed.
  - Linux: `pcscd`. On Debian/Ubuntu:

    ```sh
    sudo apt install pcscd
    sudo systemctl enable --now pcscd.socket
    ```

  - macOS: nothing to install.
  - Windows: the Smart Card service, which is on by default.

## Install

```sh
npm install --global ykwallet
ykwallet --help
```

Install the PC/SC service first, as [Requirements](#requirements) says. Each release is built from this repository by
CI and published with npm provenance: [Verify a release](docs/verify.md) shows how to check yours. To run from a clone
instead, see [Development](docs/development.md).

## Update

```sh
ykwallet update   # shows the latest release, and installs it after you answer y
```

It updates only a copy installed with `npm install --global`, and tells you what to run for any other. ykwallet never
looks for updates on its own. npm does not check who built a release: [Verify a release](docs/verify.md) does.

## Tab completion

```sh
ykwallet completion install   # shows the line it adds to your shell's startup file, and adds it after you answer y
```

Then open a new terminal. It works in zsh and bash, and `ykwallet update` keeps it up to date. To undo it, remove that
line, which ends in `# ykwallet completion`, from the file it named.

In bash you may not need this: a recent `bash-completion` package finds the script of an npm install by itself. Try Tab
first.

Completion never starts ykwallet, and never suggests an address, a hash, an amount or a chain id. If you switch to
another Node.js with a version manager, its global packages live elsewhere: run the command again there.

## Quick start

Set up the key once per YubiKey, then check its addresses any time:

```sh
ykwallet setup    # writes the key to the card, prints its address
ykwallet address  # proves both keys with the user PIN, prints the Ethereum and Bitcoin addresses
```

Sign a Safe transaction from JSON or built in the terminal, without the network unless a Queue Service is set:

```sh
ykwallet safe sign "$(cat tx.json)" --signer 0x<address>  # prints the signature
ykwallet safe sign                                        # or build the transaction in the terminal
```

Or let the Safe services carry the transaction and the signature ([network services](docs/services.md)), which are asked
for the first time they are needed:

```sh
ykwallet safe sign 0x<safeTxHash> --chain-id 1  # fetches, signs, then offers to push the signature
```

Receive and send bitcoin ([Bitcoin](docs/btc.md)):

```sh
ykwallet address                  # prints the bc1q… address on its second line
ykwallet btc send bc1q… 0.015     # shows the payment, signs on the card, broadcasts
```

Add the Ethereum address `ykwallet setup` prints as an owner of your Safe. [Transaction JSON](docs/transaction-json.md) shows
what goes in `tx.json`. Every command that uses a YubiKey needs an interactive terminal, and only the result (the
address, the signature or the fetched transaction) goes to stdout, so `> file` captures it.

> [!WARNING]
> `ykwallet setup` **writes to the card**. Read [Seed-backed keys](SECURITY.md#seed-backed-keys) and pass the
> [hardware checklist](docs/setup-hardware-checklist.md) on a spare YubiKey before you use it for a real key.

> [!TIP]
> No YubiKey found? GnuPG's scdaemon is probably holding the card: run `gpgconf --kill scdaemon`.

## Documentation

Read these in order the first time:

1. [Hardware checklist](docs/setup-hardware-checklist.md): manual checks of `ykwallet setup` on a spare YubiKey
2. [Setting up a YubiKey](docs/setup.md): seed or on-card key, the setup steps, failures and interrupts
3. [Signing a Safe transaction](docs/sign.md): the steps of `ykwallet safe sign`, its options and exit codes
4. [Bitcoin](docs/btc.md): the one-address model, `ykwallet btc balance` and `send`, networks
5. [Verify a release](docs/verify.md): provenance, checksums, and rebuilding from the tag

Reference:

| Guide                                        | Covers                                                                 |
| -------------------------------------------- | ---------------------------------------------------------------------- |
| [Transaction JSON](docs/transaction-json.md) | The fields, where to copy them from, and what gets decoded             |
| [Network services](docs/services.md)         | The services ykwallet contacts, their configuration and its encryption |
| [Roadmap](docs/roadmap.md)                   | Planned work: PSBT signing, fee bumping, an `eth` group                |
| [Setup FAQ](docs/setup-faq.md)               | The errors `ykwallet setup` can stop with, and their fixes             |
| [Security](SECURITY.md)                      | Threat model, card policy, supply chain, reporting a flaw              |

## Development

`yarn test` runs the unit tests (no hardware needed). `yarn run check` checks the lockfile is deduplicated and runs
Biome, `tsc` and the tests with coverage, and must pass before a change lands. See [Development](docs/development.md) and
[Architecture](docs/architecture.md). To send a change, read [Contributing](CONTRIBUTING.md); contributors (human or
agent) follow [AGENTS.md](AGENTS.md).

## License

Copyright 2026 Pooya Raki. ykwallet is open source under the [GNU Affero General Public License v3.0](LICENSE)
(`AGPL-3.0-only`): use, study, change and share it for any purpose. If you distribute it, or let people use a modified
copy over a network, you must publish your full source under the same license.

To use it in a product without the AGPL's obligations, ask for a commercial license through
[GitHub](https://github.com/PooyaRaki).

YubiKey is a trademark of Yubico AB, and Safe of Safe Ecosystem Foundation. This project is independent and is not
affiliated with, endorsed by or sponsored by either.
