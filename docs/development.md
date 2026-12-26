# Development

## From a clone

You need the Node.js version in [.node-version](../.node-version), or later (`yarn install` refuses an older one);
Yarn through Corepack (`npm install --global --ignore-scripts corepack && corepack enable`), which installs the version
`packageManager` names and checks its SHA-512; and the PC/SC service from the [README](../README.md#requirements).

```sh
yarn install --immutable                         # never changes the lockfile
yarn setup                                       # the same as ykwallet setup
yarn address                                     # the same as ykwallet address
yarn sign "$(cat tx.json)" --signer 0x<address>  # the same as ykwallet safe sign
```

`yarn ykwallet <command>` runs any command from the source (`yarn ykwallet --help` lists them); `yarn sign`, `yarn setup`
and `yarn address` are short for `yarn ykwallet safe sign`, `yarn ykwallet setup` and `yarn ykwallet address`.

## Commands

| Command          | What it does                                                                                                                                                                            |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `yarn test`      | Unit tests with Vitest. No hardware needed; zsh and bash are.                                                                                                                           |
| `yarn run check` | A deduplicated lockfile, the Yarn constraints, Biome (every rule, nursery included; warnings are errors), strict `tsc`, and the tests with coverage (thresholds in `vitest.config.ts`). |
| `yarn run fix`   | Applies Biome's safe fixes.                                                                                                                                                             |
| `yarn run audit` | Fails on a known vulnerability of any severity in a dependency.                                                                                                                         |

- **No build step from a clone.** Node runs the `.ts` files itself (type stripping), and the `#src/*` alias is a Node
  subpath import (`imports` in `package.json`). Vitest resolves the same imports; [vitest.config.ts](../vitest.config.ts)
  holds its settings.
- **The published package.** Node does not strip types inside `node_modules`, so the package ships JavaScript.
  `yarn build` ([vite.build.config.ts](../vite.build.config.ts)) bundles `src/main.ts` and the PC/SC worker into
  `dist/`, unminified, with source maps. The `dependencies` are bundled too, at the versions `yarn.lock` pins, into
  `dist/npm-<package>-<version>-<hash>.js` files apart from this project's code; the pack action leaves them out of the
  published `package.json`, so an install fetches nothing else. The build writes their licenses to
  `dist/THIRD-PARTY-NOTICES.txt` and lists them in `dist/sbom.cdx.json`
  ([src/packaging/](../src/packaging/)), and fails on a package without a license file. It also writes
  the `ykwallet` command, `dist/bin/ykwallet.js`, which only loads the bundle, and the zsh and bash completion scripts,
  under `dist/share/`. bash-completion finds its script through that `bin` folder, so keep the two side by side. The build is reproducible: two builds give the same bytes. `yarn pack` builds first.
- **Entry point.** [src/main.ts](../src/main.ts) reads the language setting first, then only
  reads the real process (streams, signals, `package.json`, the
  Node.js version, randomness, the clock, the environment, the file system and `fetch`) and hands it to
  `createAppModule` ([app.module.ts](../src/app.module.ts)), which builds the PC/SC, config and YubiKey modules, gives
  each command module what it needs, and returns the router of the CLI module
  ([cli.module.ts](../src/cli/cli.module.ts)). The router refuses an old Node.js, answers help and
  `--version`, and runs a command. No test imports `main.ts`, so it is not in the coverage report; `app.module.ts` and
  everything below it are tested with fakes.
- **Installs.** `.yarnrc.yml` freezes the lockfile, pins exact versions and refuses releases younger than 7 days, and
  [yarn.config.cjs](../yarn.config.cjs) refuses any dependency that is not an exact version.
  No dependency may run an install script, and none needs one: the PC/SC library is the system's own, loaded with
  `node:ffi`. After adding or upgrading a dependency, run `yarn dedupe` so each package resolves to as few versions as
  possible; `yarn dedupe --check` fails on a lockfile that could be smaller. See
  [Supply chain](../SECURITY.md#supply-chain).
- **CI** ([ci.yml](../.github/workflows/ci.yml)) runs on every push to `main` and every pull request: typecheck,
  Biome, `yarn npm audit`, `yarn dedupe --check`, `yarn constraints`, the tests with coverage, the build (twice,
  compared byte for byte, then started), a Trivy scan, and zizmor and actionlint on the workflows. A pull request also
  gets dependency review. Its `package` jobs bind the system PC/SC library, pack the tarball as a release does,
  install it with Yarn into an empty project and run it, on Linux, macOS and Windows. Each job has only the
  permissions it needs, stops after 5 minutes, and on Linux reaches only the hosts it lists (Harden-Runner).
  The macOS job also stops about 5 minutes after the run starts, even while it still waits for a runner: `macos-timer`
  waits, then `macos-limit` takes its place in their concurrency group.
  [.github/zizmor.yml](../.github/zizmor.yml) lists the zizmor exceptions and why. Dependabot proposes dependency and
  GitHub Actions updates weekly; the versions pinned inside the workflows (Corepack, Trivy, zizmor, the actionlint
  image) it does not see, so bump those by hand. [audit.yml](../.github/workflows/audit.yml) audits the locked
  dependencies, and those of the latest release, every day.

[Architecture](architecture.md) explains how `src/` is layered. Contributors (human or agent) follow
[AGENTS.md](../AGENTS.md).

## Releasing

The [release workflow](../.github/workflows/release.yml) publishes to npm when a `v<version>` tag is pushed. Its
`build` job refuses a tag that does not match `version` in `package.json` or is not on `main`, runs `yarn run check`,
and packs the tarball with the [pack action](../.github/actions/pack/action.yml), which leaves out the `package.json`
fields only a clone uses. The `attest` job signs a build provenance attestation for every file in `SHA256SUMS`. The
`publish` job waits for approval in the `npm` environment, checks that attestation, then publishes the tarball with
provenance through npm trusted publishing: with npm, since `yarn npm publish` can only pack the working tree, which
would mean running project code in the one job that can publish. The `github-release` job attaches the tarball and
`SHA256SUMS` to a GitHub release. [verify.md](verify.md) shows users how to check a release.

### The first time only

npm needs a package to exist before a trusted publisher can be set up. Publish an empty placeholder by hand, so that
every real version, `0.1.0` included, comes from the workflow with provenance and checksums:

1. Reserve the name with a placeholder that holds no code, then deprecate it:

   ```sh
   mkdir ykwallet-placeholder && cd ykwallet-placeholder
   echo '{}' > package.json
   npm pkg set name=ykwallet version=0.0.0 license=AGPL-3.0-only \
     description='Placeholder with no code: install ykwallet 0.1.0 or later.'
   npm publish --access public
   npm deprecate ykwallet@0.0.0 'Placeholder with no code: install ykwallet 0.1.0 or later.'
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

### When a dependency needs a security fix

The bundle carries its dependencies, so users get the fix only from a new release: when the daily audit fails or
Dependabot opens a security update for a runtime dependency, merge the update and release. The audit's second step
checks the latest release tag, so it stays red until the release is out.

`npm audit` cannot see the bundled packages, and `ykwallet` looks for updates only when asked. So once the release is
out, publish a security advisory on GitHub (Security → Advisories) for the npm package `ykwallet`: the affected versions
are those before the new one, and the text links the dependency's own advisory.

### Each release

1. Run the [hardware checklist](setup-hardware-checklist.md), section 9 on Linux, macOS and Windows.
2. Bump `version` in `package.json`, commit, and push to `main`. Wait for CI, including the `package` jobs on all three
   operating systems.
3. Push a tag named after the version: `git tag v<version> && git push origin v<version>`.
4. Approve the `publish` job in the workflow run.
5. Once it is out, follow [verify.md](verify.md) against the published version, all four ways, and check on npmjs.com
   that the README's links lead to the repository. From the second release on, run section 10 of the hardware
   checklist too.
