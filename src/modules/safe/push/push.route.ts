import { guardRoute } from '#src/core/router/guard-route.ts';
import type { CardAccess } from '#src/core/guard/guard.types.ts';
import type { PushModule } from '#src/modules/safe/push/push.types.ts';
import { PUSH_MESSAGES } from '#src/modules/safe/push/push.messages.ts';
import type { RouteGuard, CommandRoute } from '#src/core/router/router.types.ts';

/**
 * Registers the `push` module as the route `push`, behind the PIN guard.
 *
 * @param {PushModule} module - The `push` module.
 * @param {RouteGuard<CardAccess>} guard - Unlocks the YubiKey whose configuration names the Queue Service.
 *
 * @returns {CommandRoute} The route, with its summary and its help.
 */
export function createPushRoute(module: PushModule, guard: RouteGuard<CardAccess>): CommandRoute {
  return guardRoute(guard, {
    kind: 'command',
    names: ['push'],
    summary: PUSH_MESSAGES.summary,
    help: PUSH_MESSAGES.help,
    check: module.check,
    run: module.run,
  });
}
