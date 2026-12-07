# Development

## From a clone

You need Node.js 26.13.1+, Yarn 4.18.1 through Corepack (`npm install --global corepack && corepack enable`), and the
PC/SC service from the [README](../README.md#requirements).

```sh
yarn install --immutable                         # never changes the lockfile
yarn setup                                       # the same as yksafe setup
yarn address                                     # the same as yksafe address
yarn sign "$(cat tx.json)" --signer 0x<address>  # the same as yksafe sign
```

`yarn yksafe <command>` runs any command from the source (`yarn yksafe --help` lists them); `yarn sign`, `yarn setup`
and `yarn address` are short for `yarn yksafe sign`, `yarn yksafe setup` and `yarn yksafe address`.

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
  the three commands: `runSetupCommand` ([setup-command.ts](../src/features/setup/setup-command.ts)),
  `runSignCommand` ([sign-command.ts](../src/features/sign/sign-command.ts)) and `runAddressCommand`
  ([address-command.ts](../src/features/address/address-command.ts)). The router answers help and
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

The [release workflow](../.github/workflows/release.yml) publishes to npm when a `v<version>` tag is pushed. Its
`build` job refuses a tag that does not match `version` in `package.json` or is not on `main`, runs `yarn run check`,
and packs the tarball with the [pack action](../.github/actions/pack/action.yml), which leaves out the `package.json`
fields only a clone uses. The `publish` job waits for approval in the `npm` environment, then publishes the tarball with
provenance through npm trusted publishing. The `github-release` job attaches the tarball and `SHA256SUMS` to a GitHub
release. [verify.md](verify.md) shows users how to check a release.

### The first time only

npm needs a package to exist before a trusted publisher can be set up. Publish an empty placeholder by hand, so that
every real version, `0.1.0` included, comes from the workflow with provenance and checksums:

1. Reserve the name with a placeholder that holds no code, then deprecate it:

   ```sh
   mkdir yksafe-placeholder && cd yksafe-placeholder
   echo '{}' > package.json
   npm pkg set name=yksafe version=0.0.0 license=PolyForm-Noncommercial-1.0.0 \
     description='Placeholder with no code: install yksafe 0.1.0 or later.'
   npm publish --access public
   npm deprecate yksafe@0.0.0 'Placeholder with no code: install yksafe 0.1.0 or later.'
   ```

2. On GitHub, in Settings → Environments, create the environment `npm` before the first tag (GitHub would otherwise
   create it unprotected): add yourself as a required reviewer, and allow deployments only from tags matching `v*`.
3. On GitHub, in Settings → Rules, add a tag ruleset for `v*` that only you can bypass, so nobody else can create,
   move or delete a release tag.
4. On npmjs.com, in the package settings, add a trusted publisher: this GitHub repository, the workflow `release.yml`
   and the environment `npm`.
5. Still in the package settings, under Publishing access, choose "Require two-factor authentication and disallow
   tokens". From then on only the workflow can publish. Make sure your npm account itself uses 2FA, ideally with a
   security key.
6. On GitHub, in Settings → Security, check that private vulnerability reporting is on: [SECURITY.md](../SECURITY.md)
   sends reports there.

### Each release

1. Run the [hardware checklist](setup-hardware-checklist.md), section 9 on Linux, macOS and Windows.
2. Bump `version` in `package.json`, commit, and push to `main`. Wait for CI, including the `package` jobs on all three
   operating systems.
3. Push a tag named after the version: `git tag v<version> && git push origin v<version>`.
4. Approve the `publish` job in the workflow run.
5. Once it is out, follow [verify.md](verify.md) against the published version, all three ways, and check on npmjs.com
   that the README's links lead to the repository.
