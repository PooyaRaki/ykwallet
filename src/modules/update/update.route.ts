import type { Loader } from '#src/shared/async/async.types.ts';
import type { CommandRoute } from '#src/core/router/router.types.ts';
import type { UpdateModule } from '#src/modules/update/update.types.ts';
import { UPDATE_MESSAGES } from '#src/modules/update/update.messages.ts';

/**
 * Registers the update module as the route `update`.
 *
 * @param {Loader<UpdateModule>} load - Loads the update module.
 *
 * @returns {CommandRoute} The route, with its summary and its help.
 */
export function createUpdateRoute(load: Loader<UpdateModule>): CommandRoute {
  return {
    kind: 'command',
    summary: UPDATE_MESSAGES.summary,
    help: UPDATE_MESSAGES.help,
    run: async (args: readonly string[]): Promise<number> => (await load()).run(args),
  };
}
