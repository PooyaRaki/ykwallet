import { runCompletionInstallCommand } from '#src/modules/completion/completion.command.ts';
import type { CompletionModule, CompletionModuleDependencies } from '#src/modules/completion/completion.types.ts';

/**
 * Builds the `completion` module: the command of `ykwallet completion install`, bound to its dependencies.
 *
 * @param {CompletionModuleDependencies} deps - What the setup needs.
 *
 * @returns {CompletionModule} The command, ready to register as a route.
 */
export function createCompletionModule(deps: CompletionModuleDependencies): CompletionModule {
  return {
    run: (args: readonly string[]): Promise<number> => runCompletionInstallCommand(args, deps),
  };
}
