import type { CommandRoute } from '#src/core/router/router.types.ts';
import type { SetupModule } from '#src/modules/setup/setup.types.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';

/**
 * Registers the `setup` module as the route `setup`.
 *
 * @param {SetupModule} module - The `setup` module.
 *
 * @returns {CommandRoute} The route, with its summary and its help.
 */
export function createSetupRoute(module: SetupModule): CommandRoute {
  return {
    kind: 'command',
    names: ['setup'],
    summary: SETUP_MESSAGES.summary,
    help: SETUP_MESSAGES.help,
    check: module.check,
    run: module.run,
  };
}
