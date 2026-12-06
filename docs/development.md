# Development

| Command          | What it does                                                                                                                                     |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `yarn test`      | Unit tests with Vitest. No hardware needed.                                                                                                      |
| `yarn run check` | A deduplicated lockfile, Biome (`all` preset, warnings are errors), strict `tsc`, and the tests with coverage (99% of lines, 100% of functions). |
| `yarn run fix`   | Applies Biome's safe fixes.                                                                                                                      |
| `yarn run audit` | Fails on a known high or critical vulnerability in a dependency.                                                                                 |

- **No build step.** Node runs the `.ts` files itself (type stripping), and the `#src/*` alias is a Node subpath import
  (`imports` in `package.json`). Vitest resolves the same imports; [vitest.config.ts](../vitest.config.ts) holds its
  settings.
- **Entry points.** [src/bin/sign.ts](../src/bin/sign.ts) and [src/bin/setup.ts](../src/bin/setup.ts) only connect the
  real process streams and the PC/SC worker (`createFfiPcscContext`) to `runSignCommand`
  ([sign-command.ts](../src/features/sign/sign-command.ts)) and `runSetupCommand`
  ([setup-command.ts](../src/features/setup/setup-command.ts)). No test imports them, so they are not in the coverage
  report. Everything else is tested with fakes.
- **Installs.** `.yarnrc.yml` freezes the lockfile, pins exact versions and refuses releases younger than 7 days.
  No dependency may run an install script, and none needs one: the PC/SC library is the system's own, loaded with
  `node:ffi`. After adding or upgrading a dependency, run `yarn dedupe` so each package resolves to as few versions as
  possible; `yarn dedupe --check` fails on a lockfile that could be smaller. See
  [Supply chain](../SECURITY.md#supply-chain).
- **CI** ([ci.yml](../.github/workflows/ci.yml)) runs on every push: typecheck, Biome, `yarn npm audit`,
  `yarn dedupe --check`, the tests with coverage (the Codecov upload is disabled for now) and a Trivy scan. Dependabot
  proposes dependency and GitHub Actions updates weekly.

[Architecture](architecture.md) explains how `src/` is layered. Contributors (human or agent) follow
[AGENTS.md](../AGENTS.md).
