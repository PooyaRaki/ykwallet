import { runHelpCommand } from '#src/modules/help/help.command.ts';
import { ROUTER_MESSAGES } from '#src/core/router/router.messages.ts';
import type { HelpModule, HelpModuleDependencies } from '#src/modules/help/help.types.ts';

/**
 * Builds the help module: it prints the help of the path the CLI resolved.
 *
 * @param {HelpModuleDependencies} deps - The outputs and the route tree, read when help runs.
 *
 * @returns {HelpModule} The help command.
 */
export function createHelpModule(deps: HelpModuleDependencies): HelpModule {
  return {
    run: (path: readonly string[]): Promise<number> => runHelpCommand(path, deps),
    check: (args: readonly string[]): void => {
      if (args.length > 0) {
        throw new Error(ROUTER_MESSAGES.helpAlone('--help', []));
      }
    },
  };
}
