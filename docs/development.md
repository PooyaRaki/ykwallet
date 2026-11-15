# Development

| Command          | What it does                                                                                                            |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `yarn test`      | Unit tests with Vitest. No hardware needed.                                                                             |
| `yarn run check` | Biome (`all` preset, warnings are errors), strict `tsc`, and the tests with coverage (99% of lines, 100% of functions). |
| `yarn run fix`   | Applies Biome's safe fixes.                                                                                             |
| `yarn run audit` | Fails on a known high or critical vulnerability in a dependency.                                                        |

- **No build step.** Node runs the `.ts` files itself (type stripping), and the `#src/*` alias is a Node subpath import
  (`imports` in `package.json`). Vitest resolves the same imports; [vitest.config.ts](../vitest.config.ts) holds its
  settings.
- **Entry points.** [src/bin/sign.ts](../src/bin/sign.ts) and [src/bin/setup.ts](../src/bin/setup.ts) only connect the
  real process streams and the native pcsclite binding to `runSignCommand`
  ([sign-command.ts](../src/features/sign/sign-command.ts)) and `runSetupCommand`
  ([setup-command.ts](../src/features/setup/setup-command.ts)). No test imports them, so they are not in the coverage
  report. Everything else is tested with fakes.
- **Installs.** `.yarnrc.yml` freezes the lockfile, pins exact versions and refuses releases younger than 7 days.
  `@pokusew/pcsclite` is the only dependency allowed to run an install script, which builds its native addon. See
  [Supply chain](../SECURITY.md#supply-chain).
- **CI** ([ci.yml](../.github/workflows/ci.yml)) runs on every push: typecheck, Biome, `yarn npm audit`, the tests with
  coverage (the Codecov upload is disabled for now) and a Trivy scan. Dependabot proposes dependency and GitHub Actions
  updates weekly.

[Architecture](architecture.md) explains how `src/` is layered. Contributors (human or agent) follow
[AGENTS.md](../AGENTS.md).
