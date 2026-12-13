# ykwallet

[![CI](https://github.com/PooyaRaki/ykwallet/actions/workflows/ci.yml/badge.svg)](https://github.com/PooyaRaki/ykwallet/actions/workflows/ci.yml)
[![License: PolyForm Noncommercial 1.0.0](https://img.shields.io/badge/license-PolyForm%20Noncommercial%201.0.0-blue)](LICENSE.md)
[![Node.js](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FPooyaRaki%2Fykwallet%2Fmain%2Fpackage.json&query=%24.engines.node&label=node&color=green&logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![Yarn](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FPooyaRaki%2Fykwallet%2Fmain%2Fpackage.json&query=%24.packageManager&label=yarn&color=blue&logo=yarn&logoColor=white)](https://yarnpkg.com)

Sign [Safe](https://safe.global) multisig transactions offline, from the command line, with the OpenPGP signature key
of a YubiKey.

Not affiliated with or endorsed by Yubico or Safe Ecosystem Foundation.

`ykwallet safe sign` takes a Safe transaction as JSON, computes its EIP-712 `safeTxHash`, shows what it does, and has
the YubiKey sign it over PC/SC. The result is a 65-byte owner signature (`r‖s‖v`) that Safe accepts.

## Highlights

- 🔌 **Offline by default.** Nothing touches the network until you run `ykwallet mode online`. Offline, you give the
  transaction as JSON or build it in the terminal, field by field or in a form. Online, `ykwallet safe sign <safeTxHash>`
  fetches the pending transaction from the Safe Transaction Service, and the signature can go straight to the Safe
  Queue Service.
- 🧮 **Computes the hash itself.** A `safeTxHash` given in the JSON must match it.
- 🔍 **Shows what you sign.** Decodes ERC-20 calls, Safe configuration changes and MultiSend batches, and warns about
  risky calls. Refuses any DELEGATECALL except a MultiSend batch to a published Safe MultiSend contract.
- 🛡️ **Enforces a [card policy](SECURITY.md#card-policy).** Checked once, right after the cards are found: `ykwallet safe sign`
  and `ykwallet address` never offer a card that breaks it or has a blocked user or admin PIN. Only firmware older than
  5.7 can be let through, by `ykwallet safe sign --i-accept-old-firmware`.
- 🔒 **Read-only signing.** `ykwallet safe sign` and `ykwallet address` never write to the card. Only `ykwallet setup` does.
- 🪪 **Proven addresses.** `ykwallet address` prints a key's signer address only after the card signs a random challenge
  with the user PIN that recovers to it, so a device cannot report an address whose key it does not hold.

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

## Quick start

```sh
ykwallet setup                                       # once per YubiKey: creates or restores the key, prints its address
ykwallet address                                     # any time: proves the key with the user PIN, prints its address
ykwallet safe sign "$(cat tx.json)" --signer 0x<address>  # prints the signature
ykwallet safe sign                                        # or build the transaction in the terminal
```

Or let the Safe services carry the transaction and the signature ([offline and online mode](docs/services.md)):

```sh
ykwallet mode online                       # once; the services are asked for the first time they are needed
ykwallet safe sign 0x<safeTxHash> --chain-id 1  # fetches, signs, then offers to push the signature
```

Add the address `ykwallet setup` prints as an owner of your Safe. [Transaction JSON](docs/transaction-json.md) shows
what goes in `tx.json`. `setup`, `address` and `sign` need an interactive terminal, and only the result (the address,
the signature or the fetched transaction) goes to stdout, so `> file` captures it.

> [!WARNING]
> `ykwallet setup` **writes to the card**. Read [Seed-backed keys](SECURITY.md#seed-backed-keys) and pass the
> [hardware checklist](docs/setup-hardware-checklist.md) on a spare YubiKey before you use it for a real key.

> [!TIP]
> No YubiKey found? GnuPG's scdaemon is probably holding the card: run `gpgconf --kill scdaemon`.

## Documentation

Read these in order the first time:

1. [Hardware checklist](docs/setup-hardware-checklist.md): manual checks of `ykwallet setup` on a spare YubiKey
2. [Setting up a YubiKey](docs/setup.md): seed or on-card key, the setup steps, failures and interrupts
3. [Signing a transaction](docs/sign.md): the signing steps, options and exit codes
4. [Verify a release](docs/verify.md): provenance, checksums, and rebuilding from the tag

Reference:

| Guide                                        | Covers                                                     |
| -------------------------------------------- | ---------------------------------------------------------- |
| [Transaction JSON](docs/transaction-json.md) | The fields, where to copy them from, and what gets decoded |
| [Offline and online mode](docs/services.md)  | `ykwallet mode`, the Safe services and their configuration |
| [Setup FAQ](docs/setup-faq.md)               | The errors `ykwallet setup` can stop with, and their fixes |
| [Security](SECURITY.md)                      | Threat model, card policy, supply chain, reporting a flaw  |

## Development

`yarn test` runs the unit tests (no hardware needed). `yarn run check` checks the lockfile is deduplicated and runs
Biome, `tsc` and the tests with coverage, and must pass before a change lands. See [Development](docs/development.md) and
[Architecture](docs/architecture.md). To send a change, read [Contributing](CONTRIBUTING.md); contributors (human or
agent) follow [AGENTS.md](AGENTS.md).

## License

[PolyForm Noncommercial 1.0.0](LICENSE.md): use, study, change, share and fork it for any noncommercial purpose.
Selling it or using it commercially is not allowed. It is source-available, not OSI-approved open source.

YubiKey is a trademark of Yubico AB, and Safe of Safe Ecosystem Foundation. This project is independent and is not
affiliated with, endorsed by or sponsored by either.
