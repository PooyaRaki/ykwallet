import type { CommandRoute } from '#src/core/router/router.types.ts';
import type { PushModule } from '#src/modules/safe/push/push.types.ts';
import { PUSH_MESSAGES } from '#src/modules/safe/push/push.messages.ts';

/**
 * Registers the `push` module as the route `push`.
 *
 * @param {PushModule} module - The `push` module.
 *
 * @returns {CommandRoute} The route, with its summary and its help.
 */
export function createPushRoute(module: PushModule): CommandRoute {
  return {
    kind: 'command',
    names: ['push'],
    summary: PUSH_MESSAGES.summary,
    help: PUSH_MESSAGES.help,
    check: module.check,
    run: module.run,
  };
}
