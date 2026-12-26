import { runCommand } from '#src/core/terminal/command-runner.ts';
import type { VersionModuleDependencies } from '#src/modules/version/version.types.ts';

/**
 * Prints the version on stdout, once its arguments are checked. With no arguments there is nothing to check, so the
 * schema is not loaded.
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
  return await runCommand(deps.stderr, async (): Promise<void> => {
    if (args.length > 0) {
      const { checkVersionArguments } = await import('#src/modules/version/version-arguments.ts');
      checkVersionArguments(args);
    }
    deps.stdout.write(`${version}\n`);
  });
}
