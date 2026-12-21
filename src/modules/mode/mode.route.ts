import { MODE } from '#src/core/config/config.constants.ts';
import type { ModeModule } from '#src/modules/mode/mode.types.ts';
import { MODE_MESSAGES } from '#src/modules/mode/mode.messages.ts';
import type { CommandRoute } from '#src/core/router/router.types.ts';

/**
 * Registers the `mode` module as the route `mode`.
 *
 * @param {ModeModule} module - The `mode` module.
 *
 * @returns {CommandRoute} The route, with its summary and help.
 */
export function createModeRoute(module: ModeModule): CommandRoute {
  return {
    kind: 'command',
    names: ['mode'],
    summary: MODE_MESSAGES.summary,
    help: MODE_MESSAGES.help,
    words: [[MODE.OFFLINE, MODE.ONLINE]],
    check: module.check,
    run: module.run,
  };
}
