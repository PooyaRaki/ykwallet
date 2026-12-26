# Architecture

How `src/` is organized, and the rules that keep it that way. The shape follows a NestJS app (modules, a root module
that wires them, an entry point that bootstraps), without installing Nest: modules are plain factory functions, not
decorated classes.

## The tree

```text
src/
  main.ts            reads the process and runs the app (Nest's main.ts)
  app.module.ts      gives every module a loader and wires them; no logic of its own (Nest's AppModule)
  app.route.ts       lists the words of each feature module's route at the top level (Nest's RouterModule)
  cli/               the router: an old Node.js refused, the words walked down the route tree
  packaging/         names the bundled dependencies and writes their licenses and the SBOM; only the build uses it
  completion/        generates the zsh and bash completion scripts from the route tree; only the build uses it, and it
                     writes them into dist/share/
  modules/           the commands; they never import each other
    setup/           ykwallet setup: prompts, seed phrase entry and display, card writer, card reset, the check after
    config/          ykwallet config: api-key stores the Safe API key in the encrypted configuration, and
                     unblock-pin sets a new user PIN in place of a blocked one
    update/          ykwallet update: looks up the latest release on npm, asks, and has npm install it
    completion/      ykwallet completion install: adds the line that loads Tab completion to the shell's startup file
    address/         ykwallet address: proves the key with a signed random challenge, then prints its address
    help/            ykwallet --help at every level: the overview of a level, or one command's help
    version/         ykwallet --version
    safe/            ykwallet safe: a module grouping the Safe commands; nothing outside it imports its folders
      fetch/         ykwallet safe fetch: a pending transaction from the Transaction Service, as JSON for safe sign
      sign/          ykwallet safe sign; safe/: what it shows of a Safe transaction (decoding, display, DELEGATECALL
                     policy); builder/: the transaction asked for in the terminal, field by field or in a form
      push/          ykwallet safe push: a signature added to a pending transaction on the Queue Service
      tx/            library: the Safe transaction (schema, types, EIP-712 hash), shared by fetch and sign
      api/           library: the Safe services, asking for a service the first time it is needed
    btc/             ykwallet btc: a module grouping the Bitcoin commands; nothing outside it imports its folders
      address/       ykwallet btc address: proves the Bitcoin key with a signed random challenge, prints its address
      balance/       ykwallet btc balance: the address's balance and unspent outputs, from the Esplora server
      send/          ykwallet btc send: plan, confirm, sign each input on the card, broadcast
      tx/            library: amounts, destinations, the spend plan, the check of each spent output, fee warnings, the
                     transaction and its signing digests; no terminal, no network
      api/           library: the Esplora client (unspent outputs, transactions, fee estimates, broadcast)
  core/              what the commands are built on
    guard/           module: the PIN guards in front of every command that uses a YubiKey; they build the wallets
    wallet/          the facade a command works with: the terminal, its settings, an address and signing; types only
    yubikey/         module: discovery with the card policy, key choice, card sessions, PIN prompts and signing
    card/            library: what a YubiKey's OpenPGP card says (info, identity, policy, firmware), signing on it
    openpgp/         library: OpenPGP card commands, data objects, KDF, fingerprints and key import
    router/          library: routes, the walk down the route tree, strict reading of a command's arguments
    apdu/            library: APDU framing, chained responses, status words, the command allowlist and BER-TLV
    crypto/          library: secp256k1 (ECDSA, recovery, scalars, public keys), BIP-32, BIP-39, Bitcoin addresses
    pcsc/            module: the system PC/SC library through node:ffi, run by a worker thread behind an adapter
    npm/             module: this package's global npm install
    terminal/        library: raw mode, prompts and forms, styling, signals, failure reporting, the command runner
    config/          module: the configuration file (~/.config/ykwallet/config-<serial>.json, one per card): the
                     services and the Bitcoin network, encrypted with a key held by the card, and the language, in a plain file of its own (language.json)
  shared/            plain helpers: async, Bitcoin network names, encoding, files, HTTP (one bounded
                     request, shared by the Safe services and Esplora), i18n, printable and shell-quoted text, running a
                     program, validation, sealed secrets, versions
  testing/           fakes and fixtures for the tests; production code never imports it
```

## Modules and libraries

A **module** binds dependencies. Its `<name>.module.ts` exports one factory, `create<Name>Module(deps)`, which takes
what the module needs and returns plain functions typed by an interface in `<name>.types.ts`, like a Nest module and
its `exports`. From outside, only the factory, the module's route and its `.types`, `.constants`, `.schemas` and
`.messages` files may be imported. The modules are `core/pcsc`, `core/npm`, `core/config`, `core/yubikey`, `core/guard`, each feature in
`modules/`, `modules/safe/` and `modules/btc/`, `modules/safe` and `modules/btc` themselves, and `cli`.

A **library** is stateless functions that take their dependencies as parameters (a `transmit` function, a terminal, a
stream). Nest keeps such helpers in plain files, and so do we: any of their files may be imported. The libraries are
`shared`, `core/apdu`, `core/crypto`, `core/openpgp`, `core/card`, `core/terminal`, `core/router`, and the Safe
module's private `modules/safe/tx` and `modules/safe/api`, which only the folders inside `modules/safe/` may import, and
likewise the Bitcoin module's private `modules/btc/tx` and `modules/btc/api`. The Bitcoin logic lives in those two
libraries, away from any terminal, so another front end could reuse it.

`app.module.ts` is the only place that wires, and it wires loaders: functions that `import()` a module and build it the
first time a command needs it. The loaders of the PC/SC, config, YubiKey and guard modules run once, so a whole run
shares them. The loader of each feature module gives it the network, the streams, signals, randomness and the clock it
needs. `app.route.ts` puts them behind their routes and guards, and the CLI module gets the routes.

### What loads when

Every start loads `main.ts`, `app.module.ts`, `app.route.ts`, the CLI and the router: enough to read the words typed.
Then only what those words reach:

| Typed                | Loads                                                                                    |
| -------------------- | ---------------------------------------------------------------------------------------- |
| `ykwallet -v`        | the version route and module                                                             |
| `ykwallet --help`    | the help module and the top-level routes, for their summaries; no other module           |
| `ykwallet safe sign` | the `safe` and `sign` routes, then the guard, YubiKey, config, `safe` and `sign` modules |

The start itself needs no library: plain functions check the language and the Node.js version, and zod loads only with
the schemas of a command that has input to check. `ykwallet -v` loads its schema only when more words were typed.

A route file holds text and flags only, so the help of a command loads neither the command nor a crypto library. A
guarded command and its guard load together before the guard starts: none of this project's code is left to load while a
card is open (viem loads one small file of its own when it checks a signature). The bundle follows the same lines, since
the bundler splits it at each `import()`. [`startup.test.ts`](../src/startup.test.ts) checks which files load.

`core/config` sits below `core/yubikey`, yet the configuration needs the card. So it declares a port, `ConfigKeySlot` in
`config.types.ts`: the serial of an unlocked card, and how to read and write its key record. The guard ties the
config module to the slot of the card it unlocked, and the command sees only its wallet's `settings`. The language has its own
plain file, since `main.ts` needs it before any card is asked for. The CLI destroys the configuration's sealed copy when
the command ends, if the command loaded it. `main.ts` is the only file that reads `process`, the file system and the
network. It hands the environment and `node:fs/promises` to `createSourcesModule` (`sources.module.ts`), which keeps new
files private to their owner and takes the API key out of the environment child processes inherit.

## Inside a feature module

```text
modules/safe/sign/
  sign.module.ts     createSignModule(deps): the command's run and check, bound to its dependencies
  sign.route.ts      createSignRoute(load, loadGuardFor): its summary, its help and how to load and run it, guarded
  sign.schemas.ts    the zod schema every argument of the command passes
  sign.command.ts    the controller: parse the arguments, run the service with the wallet, print the result
  sign.service.ts    the flow, step by step, with the confirmation prompt; no arguments, no stdout
  sign.types.ts      SignModuleDependencies, SignModule, CliArguments
  sign.messages.ts   picks the command's text, its summary and help included, in the user's language
  locales/           that text, one file per language
  safe/              what only this command needs: decoding, display and the DELEGATECALL policy
```

What every command does around its own flow (raw mode, signal handlers, one exit code for any outcome) is written
once, in [`core/terminal/command-runner.ts`](../src/core/terminal/command-runner.ts): Nest would call it an
interceptor and an exception filter.

### The wallet and the PIN guard

A command that signs, or uses settings, works with a **wallet** ([`core/wallet`](../src/core/wallet/wallet.types.ts)). It
does not know that a YubiKey is behind it, how it was opened, or that a PIN was asked. Its route is wrapped in a guard, as
with Nest's `@UseGuards`, and the guard makes the wallet:

```ts
return guardRoute(loadGuard, { kind: 'command', summary, help, load });
```

The guard checks the arguments, lists the YubiKeys with the card policy, has the user pick one, asks for its user PIN
(`blockedPin` asks for the admin PIN), and only then calls `run(args, wallet)`. It holds the card session and the raw
terminal for the whole command, resets the card at the end or on a signal, and turns any error into the exit code. The
PIN itself never leaves it. `createGuardModule` ([`core/guard`](../src/core/guard/)) builds one guard per kind of wallet:

| Guard        | For                                   | The command gets                                                  |
| ------------ | ------------------------------------- | ----------------------------------------------------------------- |
| `card`       | `config api-key`, `safe fetch`/`push` | `Wallet`: the terminal and the settings                           |
| `proof`      | `address`                             | `AddressWallet`: the terminal, the address and `prove`            |
| `signer`     | `safe sign`                           | `SigningWallet`: a `Wallet` with an address and `sign`            |
| `bitcoin`    | every `btc` command                   | `BitcoinWallet`: a `Wallet` with a public key, `prove` and `sign` |
| `blockedPin` | `config unblock-pin`                  | `BlockedWallet`: `chooseNewPin`, and nothing else                 |

`sign(what, review)` runs the review and then signs; that the guard locks the card meanwhile, warns about old firmware and
asks for the PIN again is its own business ([`card-wallets.ts`](../src/core/guard/card-wallets.ts)). So a change to what
stands in front of a command stays in `core/guard` and `core/yubikey`. To add a command: type its module as
`ContextCommand<...Wallet>`, and give its route function the guard. [`src/layers.test.ts`](../src/layers.test.ts) refuses
a command that imports the guard, the YubiKey module or a card library; only `setup` may. A `GuardedRoute` is not a `Route`, so the type
checker refuses a forgotten guard, and [`src/app.route.test.ts`](../src/app.route.test.ts) lists the few commands without
one.

## Routing

Each module registers itself in its `<name>.route.ts`, as Nest's `RouterModule` does: `create<Name>Route(load)`
returns a route with its one-line summary, its help, and a `run` that loads the module first. The route tree holds an
entry for each route: the words that reach it (`['sign']`, or a flag's spellings, `['-v', '--version']`) and how to load
it, so the router finds a command without loading the others. A group route holds the entries of its sub-modules:
`safe` holds `fetch`, `sign` and `push`, so they are typed `ykwallet safe sign`, `btc` holds `address`, `balance` and `send`, and
`completion`, a single module, holds its one command, `install`. `app.route.ts` lists the top-level
entries in the order the overview shows them.

The CLI walks the words down the tree ([`core/router`](../src/core/router/)): a group alone shows its overview, a
command runs with the words after its path. Help is the `-h`/`--help` flag at every level, never a command word. It
works anywhere in the line: it shows the help of the command the other words reach, without checking the arguments that
command was given. An unknown word names itself and the `--help` of the level it was typed at. Every command reads its
arguments with `readArguments`, which refuses repeated flags, `--`, grouped short flags and a flag missing its value,
and validates them with one zod schema in its `<name>.schemas.ts`: without a help flag, nothing typed is ignored.

A route also names its command's `options` and the fixed `words` of its positionals (`zsh` and `bash` for
`completion install`). Only [`src/completion/`](../src/completion/) reads them, to generate the scripts Tab completion runs.

## Layers

A file may import from its own layer or from a lower one, never from a higher one, and layers of the same rank never
import each other, so the feature modules cannot see one another.

```text
 completion  packaging     used by the build only
  │
 app            main.ts, app.module.ts, app.route.ts
  │
 cli
  │
 modules/safe  modules/btc
  │
 modules/setup  modules/config  modules/update  modules/completion  modules/address  modules/help
 modules/version
 modules/safe/fetch  modules/safe/sign  modules/safe/push
 modules/btc/address  modules/btc/balance  modules/btc/send
  │
 modules/safe/api  modules/btc/api
  │
 modules/safe/tx  modules/btc/tx
  │
 core/guard
  │
 core/yubikey
  │
 core/card
  │
 core/openpgp  core/wallet
  │
 core/apdu  core/crypto  core/pcsc  core/npm  core/terminal  core/config  core/router
  │
 shared
```

[`src/layers.test.ts`](../src/layers.test.ts) fails the build when an import breaks this order or reaches past a
module's public face. The ranks and the list of libraries live in
[`src/testing/testing.constants.ts`](../src/testing/testing.constants.ts); a new folder needs a rank there first.

## Inside a folder

Each folder keeps everything it owns next to its code; there is no central `types/` folder. The kind files are named
after the folder: `core/crypto/` keeps its types in `crypto.types.ts` and gets its text from `crypto.messages.ts`.

| File                    | Holds                                                                |
| ----------------------- | -------------------------------------------------------------------- |
| `<name>.module.ts`      | The module's factory (modules only).                                 |
| `<name>.command.ts`     | A feature's command: arguments in, the result out (feature modules). |
| `<name>.service.ts`     | A feature's flow (feature modules).                                  |
| `<name>.route.ts`       | The module's route: summary, help, and how to load and run it.       |
| `<module>.ts`           | Functions, or one class named after the file.                        |
| `<module>.test.ts`      | Its tests. A long suite splits as `<module>.<scenario>.test.ts`.     |
| `<module>.types.ts`     | Types and interfaces.                                                |
| `<module>.constants.ts` | Constants and fixed tables.                                          |
| `<module>.schemas.ts`   | Zod schemas for untrusted input.                                     |
| `<module>.messages.ts`  | Picks the text a person reads, in the user's language (see below).   |
| `locales/<language>.ts` | That text in one language: `locales/en.ts`, `locales/de.ts`, ...     |

A type, constant or function used by several folders lives in the lowest of them. [AGENTS.md](../AGENTS.md) has the
full rules.

## Text and languages

Each folder keeps the text it shows in its own `locales/` folder, one file per language, and its `<module>.messages.ts`
exports the one to show. The rest of the code imports only that file.
[`src/shared/i18n/`](../src/shared/i18n/) picks the language once, from the first of `YKWALLET_LANGUAGE`,
`LC_ALL`, `LC_MESSAGES` and `LANG` that is set (`de_DE.UTF-8` → `de`); a language without text, `C` and `POSIX` fall back
to English.

Text is picked while its file loads. So `main.ts` first reads the language from `language.json`, puts it in
`YKWALLET_LANGUAGE` unless that is already set, and only then imports the app. Nothing `main.ts` imports statically may
reach a messages file; [`startup.test.ts`](../src/startup.test.ts) checks that.

The tool has English, the reference, German, Spanish and French. To add another language, say Italian:

1. Add `'it'` to `LOCALES` in [`i18n.constants.ts`](../src/shared/i18n/i18n.constants.ts), the one list of supported
   locales.
2. `tsc` now fails on every messages file without Italian text. For each, add `locales/it.ts` with
   `export const IT = { ... }` and pass it to `localize` next to the others. `localize` accepts it only when it covers
   every key of the English text, and [`translations.test.ts`](../src/translations.test.ts) checks that each module has
   one file per supported locale, that no key is missing in any of them, and that each text shows the same values.
3. Keep the answers a person types (`sign`, `overwrite`, `done`, `yes`, `y`/`n`) as they are in English, and keep each
   prompt naming its answer: the guides quote them. Zod's own messages (the part that explains a refused value) stay
   English unless a zod locale is loaded.

`yarn build` runs in the `C` locale and clears `YKWALLET_LANGUAGE`, so the Tab completion scripts are in English and a
release builds to the same bytes on every machine.
