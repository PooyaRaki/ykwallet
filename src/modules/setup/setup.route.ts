import type { Loader } from '#src/shared/async/async.types.ts';
import type { CommandRoute } from '#src/core/router/router.types.ts';
import type { SetupModule } from '#src/modules/setup/setup.types.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';

/**
 * Registers the `setup` module as the route `setup`.
 *
 * @param {Loader<SetupModule>} load - Loads the `setup` module.
 *
 * @returns {CommandRoute} The route, with its summary and its help.
 */
export function createSetupRoute(load: Loader<SetupModule>): CommandRoute {
  return {
    kind: 'command',
    summary: SETUP_MESSAGES.summary,
    help: SETUP_MESSAGES.help,
    run: async (args: readonly string[]): Promise<number> => (await load()).run(args),
  };
}
