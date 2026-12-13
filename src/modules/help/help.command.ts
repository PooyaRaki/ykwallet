import { describeRoute } from '#src/modules/help/help.service.ts';
import { runCommand } from '#src/core/terminal/command-runner.ts';
import type { HelpModuleDependencies } from '#src/modules/help/help.types.ts';

/**
 * Prints the help of a path on stdout.
 *
 * @param {readonly string[]} path - The path asked about, already resolved by the CLI.
 * @param {HelpModuleDependencies} deps - The outputs and the route tree.
 *
 * @returns {Promise<number>} 0 once printed, 1 for a path that names nothing.
 */
export async function runHelpCommand(path: readonly string[], deps: HelpModuleDependencies): Promise<number> {
  return await runCommand(deps.stderr, (): Promise<void> => {
    deps.stdout.write(`${describeRoute(deps.routes(), path)}\n`);
    return Promise.resolve();
  });
}
