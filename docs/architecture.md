# Architecture

How `src/` is organized, and the rules that keep it that way.

## Layers

The code is split into layers. A file may import from its own layer or from a layer below it, never from a layer
above. `yksafe sign`, `yksafe setup` and `yksafe address` are three features on top; they share `features/common` but
never import each other.

```text
 bin                    the yksafe entry point and its router: wire the process into a command
  │
 features/sign  features/setup  features/address   the commands; each folder holds the whole flow
  │                    │                │
  └────────── features/common ──────────┘          code the commands share (key selection, PIN, card signing)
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
| `bin/`                | `yksafe.ts`, the entry point, and the router that picks the command and prints help and the version.   |
| `features/sign/`      | `yksafe sign`: arguments, the old-firmware warning, transaction confirmation and the signing session.  |
| `features/sign/safe/` | The Safe transaction: schema, EIP-712 hash, calldata and MultiSend decoding, display, owner signature. |
| `features/setup/`     | `yksafe setup`: prompts, seed phrase, key origin, the card writer and the check after writing.         |
| `features/address/`   | `yksafe address`: proves the key with a signed random challenge, then prints its address.              |
| `features/common/`    | Discovery with the card policy, the key list, the PIN tries check and prompt, signing with the card.   |
| `terminal/`           | Raw mode, line input, signals, failure reporting, and the styling (colours, headings, boxes, emojis).  |
| `device/`             | PC/SC reader discovery and waiting, card probing, firmware and card policy, the card session.          |
| `device/pcsc/`        | The PC/SC transport: the system library through `node:ffi`, run by a worker thread behind an adapter.  |
| `protocol/apdu/`      | APDU framing, chained responses, status words, the command allowlist and BER-TLV.                      |
| `protocol/openpgp/`   | OpenPGP card commands, data objects, KDF, fingerprints and key import.                                 |
| `protocol/signature/` | ECDSA helpers for secp256k1 signatures (low-s scalars, recovery id).                                   |
| `shared/`             | Hex and byte encoding, printable text, zod validation helpers, sealed secret buffers, versions.        |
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
| `<module>.messages.ts`  | The text a person reads, in every language (see below).          |

A type or constant used by several folders lives in the lowest of them. [AGENTS.md](../AGENTS.md) has the full rules.

## Text and languages

Each folder keeps the text it shows in its own `<module>.messages.ts`, next to its code, as an object per language.
[`src/shared/i18n/`](../src/shared/i18n/) picks the language once, from the first of `LC_ALL`, `LC_MESSAGES` and
`LANG` that is set (`de_DE.UTF-8` → `de`); a language without text, `C` and `POSIX` fall back to English.

To add a language, say German:

1. Add `'de'` to `Locale` in [`i18n.types.ts`](../src/shared/i18n/i18n.types.ts) and to `LOCALES` in
   [`i18n.constants.ts`](../src/shared/i18n/i18n.constants.ts).
2. `tsc` now fails on every messages file without German text. In each, add `const DE: typeof EN = { ... }` and pass
   it as `localize<typeof EN>({ en: EN, de: DE })`. The type makes the German text cover every key with the same
   placeholders.
3. Keep the answers a person types (`sign`, `overwrite`, `done`, `yes`, `y`/`n`) printable ASCII, and keep each prompt
   naming its answer: the terminal echoes only ASCII. Zod's own messages (the part after `Invalid <thing>:`) stay
   English unless a zod locale is loaded.
