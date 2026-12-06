# Development

## From a clone

You need Node.js 26.13.1+, Yarn 4.18.1 through Corepack (`npm install --global corepack && corepack enable`), and the
PC/SC service from the [README](../README.md#requirements).

```sh
yarn install --immutable                         # never changes the lockfile
yarn setup                                       # the same as yksafe setup
yarn sign "$(cat tx.json)" --signer 0x<address>  # the same as yksafe sign
```

`yarn yksafe <command>` runs any command from the source (`yarn yksafe --help` lists them); `yarn sign` and
`yarn setup` are short for `yarn yksafe sign` and `yarn yksafe setup`.

## Commands

| Command          | What it does                                                                                                                                     |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `yarn test`      | Unit tests with Vitest. No hardware needed.                                                                                                      |
| `yarn run check` | A deduplicated lockfile, Biome (`all` preset, warnings are errors), strict `tsc`, and the tests with coverage (99% of lines, 100% of functions). |
| `yarn run fix`   | Applies Biome's safe fixes.                                                                                                                      |
| `yarn run audit` | Fails on a known high or critical vulnerability in a dependency.                                                                                 |

- **No build step from a clone.** Node runs the `.ts` files itself (type stripping), and the `#src/*` alias is a Node
  subpath import (`imports` in `package.json`). Vitest resolves the same imports; [vitest.config.ts](../vitest.config.ts)
  holds its settings.
- **The published package.** Node does not strip types inside `node_modules`, so the package ships JavaScript.
  `yarn build` ([vite.build.config.ts](../vite.build.config.ts)) bundles `yksafe.ts` and the PC/SC worker into
  `dist/`, unminified, with source maps, and every dependency left as an import. The build is reproducible: two builds
  give the same bytes. `yarn pack` builds first.
- **Entry point.** [src/bin/yksafe.ts](../src/bin/yksafe.ts) only connects the real process streams and the PC/SC
  worker (`createFfiPcscContext`) to the router, `runCli` ([cli-router.ts](../src/bin/cli-router.ts)), and gives it
  the two commands: `runSetupCommand` ([setup-command.ts](../src/features/setup/setup-command.ts)) and
  `runSignCommand` ([sign-command.ts](../src/features/sign/sign-command.ts)). The router answers help and
  `--version` and runs a command. No test imports `yksafe.ts`, so it is not in the coverage report. Everything else is
  tested with fakes.
- **Installs.** `.yarnrc.yml` freezes the lockfile, pins exact versions and refuses releases younger than 7 days.
  No dependency may run an install script, and none needs one: the PC/SC library is the system's own, loaded with
  `node:ffi`. After adding or upgrading a dependency, run `yarn dedupe` so each package resolves to as few versions as
  possible; `yarn dedupe --check` fails on a lockfile that could be smaller. See
  [Supply chain](../SECURITY.md#supply-chain).
- **CI** ([ci.yml](../.github/workflows/ci.yml)) runs on every push: typecheck, Biome, `yarn npm audit`,
  `yarn dedupe --check`, the tests with coverage (the Codecov upload is disabled for now), the build (twice, compared
  byte for byte, then started) and a Trivy scan. Dependabot proposes dependency and GitHub Actions updates weekly.

[Architecture](architecture.md) explains how `src/` is layered. Contributors (human or agent) follow
[AGENTS.md](../AGENTS.md).

## Releasing

The [release workflow](../.github/workflows/release.yml) publishes to npm when a `v<version>` tag is pushed. It refuses
a tag that does not match `version` in `package.json`, runs `yarn run check`, packs the tarball, publishes it with
provenance through npm trusted publishing, and attaches the tarball and `SHA256SUMS` to a GitHub release.
[verify.md](verify.md) shows users how to check a release.

The first time only:

1. Publish `0.1.0` by hand, because npm needs the package to exist before a trusted publisher can be set up:
   `yarn pack --out yksafe.tgz`, then `npm publish yksafe.tgz --access public`.
2. On npmjs.com, in the package settings, add this GitHub repository and the workflow `release.yml` as a trusted
   publisher. The workflow then publishes with no stored token.

From then on:

1. Bump `version` in `package.json` and commit.
2. Push a tag named after it: `git tag v<version> && git push origin v<version>`.
