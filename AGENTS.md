# Agent Guidelines

Rules for any agent (or human) changing this repository. They are mandatory.

## Testing

- Use faker (`@faker-js/faker`) for all test data. Never hard-code values a generator can produce: addresses, hashes, bytes, PINs, serials, reader names, amounts, strings.
- Fixed values are allowed only where the value itself is under test: protocol constants (APDU headers, status words, tags), published test vectors, and boundary or malformed inputs (0, -1, NaN, max length + 1).
- Reuse the helpers in [src/testing/faker.ts](src/testing/faker.ts) and add new generators there instead of inlining them in a test. Shared test helpers live in [src/testing/](src/testing/), never copied into test files.
- Faker gets one seed per run: [src/testing/faker-seed-reporter.ts](src/testing/faker-seed-reporter.ts) picks it and prints it only when the run fails, and [src/testing/faker-seed.ts](src/testing/faker-seed.ts) applies it in every test file. Replay a failing run with `FAKER_SEED=<seed> yarn test`.
- Tests run on Vitest ([vitest.config.ts](vitest.config.ts)). Import test functions from `vitest` (`vi.fn`, `vi.spyOn`); the string matchers `toStartWith` and `toEndWith` come from [src/testing/string-matchers.ts](src/testing/string-matchers.ts). Vitest runs ES modules, whose exports cannot be spied on: observe a side effect (a `Buffer` call, a fake) instead.
- Test files run in parallel and share worker processes (`isolate: false`): restore every spy (`mockRestore`) and undo every change to a global before the file ends, or it leaks into the next file.

## Text

- Every string a person reads (prompts, headings, warnings, errors, the answers they type) lives in the `locales/` folder of the module that owns it, never inline. Protocol names (`GET DATA`, `PUT DATA`), command lines (`gpg --card-edit`), CLI flags and Safe field names are not text: they stay as they are.
- The text lives in the module's `locales/` folder, one file per locale in `LOCALES`, each exporting its code in capitals: `locales/en.ts` exports `EN`, the English reference, `locales/de.ts` exports `DE`, and so on. `<module>.messages.ts` only picks one: `<MODULE>_MESSAGES = localize({ en: EN, de: DE, ... })`, and code imports the text from there, never from `locales/`. `localize` makes every language match the English text, so no module declares a type for it. `LOCALES` in `src/shared/i18n/i18n.constants.ts` is the one list of supported locales, and `src/translations.test.ts` checks that every module has a file and every key for each. A new or changed text changes in every locale in `LOCALES`, in the same commit, with a real translation: never English as a placeholder. The checks catch a missing key, not an untranslated or outdated one. A message with values is a function (`(count: number): string => ...`), so a translation can reorder them.
- Tests run in English (`LC_ALL` is pinned in [vitest.config.ts](vitest.config.ts)), so a test may compare against the catalog (`SETUP_MESSAGES.aborted`) or the English text.

## Type safety

- Never suppress a lint rule in code (`// biome-ignore`, `// @ts-expect-error`, `// @ts-ignore`). Fix the code, or, when a rule must not apply, change it in [biome.json](biome.json).
- Never cast. No `as` type assertions (including `as unknown as`, `as any`, `as Error`), no `<T>value` assertions, and no non-null `!` assertions.
- Narrow types instead: type guards, `instanceof`, discriminated unions, `satisfies`, and zod schemas for untrusted input (plain checks for what every start reads, see [Design](#design)).
- `as const` is allowed: it narrows a literal, it does not override the type checker.
- Type explicitly: every parameter, every function's return, and every variable whose value is not a literal or a call gets an annotation, callbacks and arrows assigned to a typed variable included. Biome's `useExplicitType` enforces this. The exception is a literal default parameter (`x = 1`), which `noInferrableTypes` keeps unannotated: make it optional instead (`x?: number`, then `x ?? 1`).

## File structure

- Extract interfaces, types, enums and constants into their own files.
- One file has one responsibility and holds one kind of object: a file of types does not also hold constants or functions, and vice versa.
- A class gets its own exported module, named after it in kebab case (`PackedReader` → `packed-reader.ts`). Never declare a class inside another module, not even a private helper.
- Where they go: types and interfaces in `<module>.types.ts`, constants in `<module>.constants.ts`, zod schemas in `<module>.schemas.ts`, user-facing text in `locales/<language>.ts`, picked by `<module>.messages.ts`, and a module's route in `<module>.route.ts`, each in the folder of the code that owns them; functions and classes in their own module. There is no central `types/` folder: a type used by several folders lives in the lowest one that uses it.
- File names are kebab case. A dot only separates the kind suffix (`.module`, `.route`, `.command`, `.service`, `.types`, `.constants`, `.schemas`, `.messages`, `.test`): `apdu-transport.ts`, never `apdu.transport.ts`. A test file split by scenario is `<module>.<scenario>.test.ts` (`sign.command.terminal.test.ts`).

## Imports

- Order a file's imports from shortest to longest, measured on the import written as one line. Break ties alphabetically.
- Order the names inside an import (`{ a, b }`) the same way: shortest first, ties alphabetical.
- Biome cannot sort by length, so its `organizeImports` stays off and this order is kept by hand.

## Documentation

- Every function and method (exported or not, test helpers included) has a TSDoc block: a summary, then its tags.
- Each parameter gets `@param {Type} name - description`, with the type in braces and in parameter order.
- A function that returns a value gets `@returns {Type} description`. Leave it out for `void` and `Promise<void>`.
- `@throws {ErrorType} description` goes directly after `@returns`, with no blank line between them.
- Put a blank line between `@returns` and the other tags (`@param`, `@example`, ...). Without `@returns`, the same blank line separates `@param` from `@throws`.
- Descriptions say what the name does not: units, ranges, who owns or zeroes a buffer, when `undefined` comes back.

```ts
/**
 * Fetches the remaining bytes of a chained card response.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {number} length - Bytes to fetch (SW2 of the preceding 61xx response).
 *
 * @returns {Promise<Buffer>} The response data, without the status word.
 * @throws {Error} If the card answers with a status other than 9000.
 */
```

## Design

- Follow SOLID, KISS and DRY.
- Follow clean code and clean architecture best practices: small focused functions, intention-revealing names, dependencies pointing inward, and side effects (card I/O, terminal, process) kept behind interfaces so they can be faked in tests.
- The code is shaped like a NestJS app, without Nest: `src/main.ts` reads the process and calls `createAppModule` ([src/app.module.ts](src/app.module.ts)), which gives every module a loader and wires them, and lists their routes through `createAppRoutes` ([src/app.route.ts](src/app.route.ts)); nothing else wires dependencies. Feature modules live in `src/modules/<name>/`, infrastructure in `src/core/<name>/`, plain helpers in `src/shared/`, the router in `src/cli/`. Safe-only code lives in `src/modules/safe/`: a module holding the sub-feature modules `fetch`, `sign` and `push` and the private libraries `tx` and `api`, which nothing outside `modules/safe/` may import. Settings a person writes live in the configuration file, read only by `core/config`: a new setting goes into its schema there, never into a file a feature module reads itself.
- A module is built by a factory, `create<Name>Module(deps)` in `<name>.module.ts`, that binds its dependencies once and returns plain functions typed by an interface in `<name>.types.ts` (Nest's `@Module` and its `exports`). No barrel files: Biome's `noBarrelFile` refuses re-exports.
- A command loads only what it uses. `src/app.module.ts` and `src/app.route.ts` load on every start, so of a feature module, a guard or the card code they import only types: they reach the rest with `import()`, inside a `Loader`. A group (`safe`, `btc`) reaches the routes and modules of its commands the same way. All of this project's code that a command needs loads before a card is opened, never while one is open. zod loads only with the schemas of a command that has input to check: what every start reads (the language, the Node.js version) is checked by plain functions. Keep a function that needs a heavy library (viem, `@noble`, `@scure`) apart from text, constants and code that is used without it. [src/startup.test.ts](src/startup.test.ts) checks what loads from the source, [src/packaging/bundle.system.test.ts](src/packaging/bundle.system.test.ts) from the bundle.
- A module registers itself in `<name>.route.ts`, as Nest's `RouterModule` does: `create<Name>Route(load)` returns a route (`core/router`) with its summary, its help, and a `run` that loads the module first. The route file imports text, constants and the helpers of `core/router` only, never its module or a library, so help stays fast. The words that reach the route (`['sign']`, or a flag's spellings, `['-v', '--version']`) stand in its entry, `{ names, load }`, in `src/app.route.ts` or in the group route (`safe`) that holds it. A command that uses a YubiKey never asks for the PIN, opens a card or knows there is one: its module is a `ContextCommand` that works with the wallet it is given (`core/wallet`), it imports nothing of the guard, YubiKey or card layers, and its route attaches a PIN guard, `guardRoute(loadGuard, {...})`, with a guard from `core/guard`. Only `setup` uses a card without one. Help is the `-h`/`--help` flag at every level, never a command word.
- A feature module splits like a Nest feature: `<name>.command.ts` (the controller: arguments, one service call, stdout), `<name>.service.ts` (the flow, no arguments and no stdout), `<name>.module.ts` (the factory), `<name>.route.ts` (its route). Every command parses its arguments with one zod schema in its `<name>.schemas.ts`, over what `core/router`'s `readArguments` read: every word typed is validated, an unknown flag is refused, and nothing is silently ignored. The raw terminal, signal handlers and failure reporting around every command live once, in `core/terminal/command-runner.ts`.
- Logic two modules need goes down into the lowest layer they share, never into one of them: a feature module holds only its own flow. Duplicate only to keep two modules apart, and say so in a comment.
- The layers, lowest first: `shared`; `core/apdu`, `core/crypto`, `core/pcsc`, `core/npm`, `core/terminal`, `core/config`, `core/router`; `core/openpgp` and `core/wallet`; `core/card`; `core/yubikey`; `core/guard`; `modules/safe/tx` and `modules/btc/tx`; `modules/safe/api` and `modules/btc/api`; `modules/*`, `modules/safe/*` and `modules/btc/*` (the feature modules); `modules/safe` and `modules/btc`; `cli`; the root (`main.ts`, `app.module.ts`, `app.route.ts`). Import only from your own layer or a lower one; layers of the same rank never import each other, so the feature modules never see one another. Production code never imports `src/testing/`.
- `shared` and the core libraries (`apdu`, `crypto`, `openpgp`, `card`, `terminal`, `router`), and inside `modules/safe` and `modules/btc` their libraries `tx` and `api`, are stateless functions that take their dependencies as parameters: import any of their files. Every other folder is a module: from outside, import only its `<name>.module.ts`, `<name>.route.ts` and its `.types`, `.constants`, `.schemas` and `.messages` files. [src/layers.test.ts](src/layers.test.ts) enforces both rules; [docs/architecture.md](docs/architecture.md) explains each folder.

## Paradigm

- Write functions by default. Logic is stateless functions; dependencies come in as parameters typed by interfaces in the owning folder's `*.types.ts`.
- Data is plain objects: types and interfaces in `*.types.ts`, fixed tables in `*.constants.ts`.
- Use a class only for:
  1. error types (`extends Error`),
  2. a resource with a lifecycle that owns private mutable state (open/close, seal/destroy, a read cursor),
  3. test fakes that implement a side-effect interface.
- Never use a class as a namespace for static functions, and never for something with no state of its own.

## Before finishing

Run `yarn run check` (`yarn dedupe --check`, Biome, `tsc --noEmit`, and Vitest with coverage) and make sure it passes. After changing dependencies, run `yarn dedupe` first.

## Branches

- Never commit on or push a branch named after an agent or its tool (`<agent>/...`), even when a session starts on one. Before the first commit, create a branch from the up-to-date `main`, named `<type>/<topic>` with a Conventional Commits type: `fix/yubikey-wait`, `docs/branch-naming`.
- The owner permits pushing that branch and opening the pull request from it, whatever branch the session was given.

## Commits

- Every commit is signed with the owner's configured key and uses the owner's configured Git identity. No `Co-authored-by:` trailers or agent attribution.
