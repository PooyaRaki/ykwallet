# Contributing

Thanks for helping with ykwallet. It signs Safe transactions with a hardware key, so a change is judged first on whether
signing stays safe, then on whether the code stays small and easy to read.

## Before you start

- **A security flaw** goes to a private advisory, never a public issue: see
  [Reporting a vulnerability](SECURITY.md#reporting-a-vulnerability).
- **A bug**: open an issue with the version (`ykwallet --version` or the commit), the operating system, the YubiKey
  firmware, what you ran and what happened. Never paste a PIN, a seed phrase or anything else you would not publish.
- **A feature or a larger change**: open an issue first, so we agree on the approach before you write the code. A small
  fix can go straight to a pull request.

The project is open source under the [GNU Affero General Public License v3.0](LICENSE) (`AGPL-3.0-only`), and is also
offered under commercial licenses. Before your first pull request can be merged, sign the
[Contributor License Agreement](CLA.md): CLA Assistant comments on the pull request with a link, and you sign once with
your GitHub account. You keep the copyright in your work; the agreement lets the project license it under other terms
too, and promises it stays available as open source.

## Set up

Use the Node.js and Yarn versions the repository sets in `package.json` (`engines` and `packageManager`), and follow
[Development](docs/development.md#from-a-clone) for the rest. The tests need no YubiKey.

Read [Architecture](docs/architecture.md) before you change `src/`: it explains the layers, what each folder holds and
where each kind of file goes.

## Rules

[AGENTS.md](AGENTS.md) holds the project rules. They are mandatory for people and agents alike, so read them all before
your first change. Biome, `tsc` and [src/layers.test.ts](src/layers.test.ts) catch some of them; these are the ones
review catches most often:

- Test data comes from faker, through the helpers in [src/testing/faker.ts](src/testing/faker.ts). A fixed value is
  allowed only where the value itself is under test.
- Text a person reads lives in the `locales/` folder of the module that owns it, one file per language, never inline.
- No casts (`as`, `!`) and no lint suppressions: narrow the type instead.
- Every function, test helpers included, has a TSDoc block with `@param {Type} name` and `@returns {Type}`.
- Imports are sorted by hand, shortest first: Biome cannot sort by length.
- Types, constants, schemas and messages each go in their own file, and every class in its own module.

## Changes that need extra care

- **Card I/O, `ykwallet setup` or the PC/SC transport.** The tests use a fake card. Run the matching items of the
  [hardware checklist](docs/setup-hardware-checklist.md) on a **spare** YubiKey, never one that holds a real key, and
  list in the pull request which items you ran and on which operating system.
- **Behavior.** If you change a command, an option, an error, or anything [SECURITY.md](SECURITY.md) describes, update
  the README, `docs/` or SECURITY.md in the same pull request.
- **Dependencies.** Each one is a supply-chain risk for a signing tool, so avoid adding one, and explain in the issue
  why you need it. After adding or upgrading one, run `yarn dedupe` and `yarn run audit`. See
  [Supply chain](SECURITY.md#supply-chain).

## Before you open a pull request

```sh
yarn run check
```

It must pass: it checks the lockfile, then runs Biome, `tsc` and the tests against the repository's own settings and
coverage thresholds. `yarn run fix` applies Biome's safe fixes. When a test fails, the run prints its faker seed:
`FAKER_SEED=<seed> yarn test` replays it.

## Commits

- Use [Conventional Commits](https://www.conventionalcommits.org/) titles, in the imperative and lower case:
  `feat(address): add ykwallet address to print a proven signer address`. `git log` shows the scopes in use.
- Add a body that says what changed and why.
- Give each commit one reason. A refactor, a fix, a feature, docs, and CI or tooling go in separate commits; tests go
  with the code they test.
- [Sign](https://docs.github.com/en/authentication/managing-commit-signature-verification/signing-commits) every commit.
- Add no `Co-authored-by:` trailers and no AI or tool attribution.

## Pull requests

- Branch from `main`, and keep one concern per pull request.
- Say what changed and why, link the issue, and list what you tested, including any hardware checklist items.
- If an AI agent helped, it follows AGENTS.md as well ([CLAUDE.md](CLAUDE.md) points there). Read and understand the
  whole diff before you open the pull request: you answer for every line of it.
