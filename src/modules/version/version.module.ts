import { packageVersion } from '#src/modules/version/version.service.ts';
import { runVersionCommand, checkVersionArguments } from '#src/modules/version/version.command.ts';
import type { VersionModule, VersionModuleDependencies } from '#src/modules/version/version.types.ts';

/**
 * Builds the version module, reading the version once, so a broken `package.json` stops the tool before anything runs.
 *
 * @param {VersionModuleDependencies} deps - The outputs and the `package.json`.
 *
 * @returns {VersionModule} The version command.
 * @throws {Error} If `package.json` has no semantic `version`.
 */
export function createVersionModule(deps: VersionModuleDependencies): VersionModule {
  const version = packageVersion(deps.packageJson);
  return {
    run: (args: readonly string[]): Promise<number> => runVersionCommand(args, version, deps),
    check: checkVersionArguments,
  };
}
