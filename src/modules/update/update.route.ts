import type { CommandRoute } from '#src/core/router/router.types.ts';
import type { UpdateModule } from '#src/modules/update/update.types.ts';
import { UPDATE_MESSAGES } from '#src/modules/update/update.messages.ts';

/**
 * Registers the update module as the route `update`.
 *
 * @param {UpdateModule} module - The update module.
 *
 * @returns {CommandRoute} The route, with its summary and its help.
 */
export function createUpdateRoute(module: UpdateModule): CommandRoute {
  return {
    kind: 'command',
    names: ['update'],
    summary: UPDATE_MESSAGES.summary,
    help: UPDATE_MESSAGES.help,
    check: module.check,
    run: module.run,
  };
}
