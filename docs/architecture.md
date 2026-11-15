# Architecture

How `src/` is organized, and the rules that keep it that way.

## Layers

The code is split into layers. A file may import from its own layer or from a layer below it, never from a layer
above. `yarn sign` and `yarn setup` are two features on top; they share `features/common` but never import each other.

```text
 bin                    entry points: wire process streams, signals and PC/SC into a command
  │
 features/sign  features/setup     the two commands; each folder holds the whole flow
  │                    │
  └── features/common ─┘           code both commands use (key selection, PIN tries)
         │
 terminal               raw TTY input, prompts, process signals, exit codes
  │
 device                 finding, probing and opening a YubiKey over PC/SC
  │
 protocol               APDUs and BER-TLV, OpenPGP card commands, secp256k1 signatures
  │
 shared                 encoding, printable text, validation helpers, sealed secrets
```

`src/testing/` holds the fakes and fixtures for tests. It sits above every layer: tests may import it, production code
never does.

[`src/layers.test.ts`](../src/layers.test.ts) fails the build when an import breaks this order. The ranks live in
[`src/testing/layers.constants.ts`](../src/testing/layers.constants.ts); a new top folder needs a rank there first.

## Folders

| Folder                | What it holds                                                                                          |
| --------------------- | ------------------------------------------------------------------------------------------------------ |
| `bin/`                | `sign.ts` and `setup.ts`. Nothing else: they pass the real process and PC/SC binding to a command.     |
| `features/sign/`      | `yarn sign`: arguments, card policy gate, transaction confirmation and the signing session.            |
| `features/sign/safe/` | The Safe transaction: schema, EIP-712 hash, calldata and MultiSend decoding, display, owner signature. |
| `features/setup/`     | `yarn setup`: prompts, seed phrase, key origin, the card writer and the check after writing.           |
| `features/common/`    | The key list prompt and the PIN tries check, used by both commands.                                    |
| `terminal/`           | Raw mode, line input, signals, failure reporting, and the styling (colours, headings, boxes, emojis).  |
| `device/`             | PC/SC reader discovery and waiting, card probing, firmware and card policy, the card session.          |
| `protocol/apdu/`      | APDU framing, chained responses, status words, the command allowlist and BER-TLV.                      |
| `protocol/openpgp/`   | OpenPGP card commands, data objects, KDF, fingerprints and key import.                                 |
| `protocol/signature/` | ECDSA helpers for secp256k1 signatures (low-s scalars, recovery id).                                   |
| `shared/`             | Hex and byte encoding, printable text, zod validation helpers, sealed secret buffers.                  |
| `testing/`            | Fakes for the card, reader, terminal and signals; faker generators; fixtures.                          |

## Inside a folder

Each folder keeps everything it owns next to its code; there is no central `types/` folder.

| File                    | Holds                                                            |
| ----------------------- | ---------------------------------------------------------------- |
| `<module>.ts`           | Functions, or one class named after the file.                    |
| `<module>.test.ts`      | Its tests. A long suite splits as `<module>.<scenario>.test.ts`. |
| `<module>.types.ts`     | Types and interfaces.                                            |
| `<module>.constants.ts` | Constants and fixed tables.                                      |
| `<module>.schemas.ts`   | Zod schemas for untrusted input.                                 |

A type or constant used by several folders lives in the lowest of them. [AGENTS.md](../AGENTS.md) has the full rules.
