import { runCommand } from '#src/core/terminal/command-runner.ts';
import { readArguments } from '#src/core/router/read-arguments.ts';
import { parseArguments } from '#src/core/router/parse-arguments.ts';
import { VERSION_OPTIONS } from '#src/modules/version/version.constants.ts';
import { versionArgumentsSchema } from '#src/modules/version/version.schemas.ts';
import type { VersionModuleDependencies } from '#src/modules/version/version.types.ts';

/**
 * Validates the arguments of `ykwallet --version`: there must be none.
 *
 * @param {readonly string[]} args - The arguments after the flag.
 *
 * @throws {Error} For any positional or flag.
 */
export function checkVersionArguments(args: readonly string[]): void {
  parseArguments(versionArgumentsSchema, readArguments(args, VERSION_OPTIONS, []));
}

/**
 * Prints the version on stdout, once its arguments are checked.
 *
 * @param {readonly string[]} args - The arguments after the flag.
 * @param {string} version - The version to print.
 * @param {VersionModuleDependencies} deps - Where the version and an error go.
 *
 * @returns {Promise<number>} 0 once printed, 1 for any argument.
 */
export async function runVersionCommand(
  args: readonly string[],
  version: string,
  deps: VersionModuleDependencies,
): Promise<number> {
  return await runCommand(deps.stderr, (): Promise<void> => {
    checkVersionArguments(args);
    deps.stdout.write(`${version}\n`);
    return Promise.resolve();
  });
}
