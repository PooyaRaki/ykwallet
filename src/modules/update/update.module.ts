import { runUpdateCommand, checkUpdateArguments } from '#src/modules/update/update.command.ts';
import type { UpdateModule, UpdateModuleDependencies } from '#src/modules/update/update.types.ts';

/**
 * Builds the `update` module: its command, bound to its dependencies.
 *
 * @param {UpdateModuleDependencies} deps - What the update needs.
 *
 * @returns {UpdateModule} The command, ready to register as a route.
 */
export function createUpdateModule(deps: UpdateModuleDependencies): UpdateModule {
  return {
    run: (args: readonly string[]): Promise<number> => runUpdateCommand(args, deps),
    check: checkUpdateArguments,
  };
}
