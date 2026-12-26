import { guardRoute } from '#src/core/router/guard-route.ts';
import type { Wallet } from '#src/core/wallet/wallet.types.ts';
import type { PushModule } from '#src/modules/safe/push/push.types.ts';
import { PUSH_MESSAGES } from '#src/modules/safe/push/push.messages.ts';
import type { RouteGuard, CommandRoute } from '#src/core/router/router.types.ts';

/**
 * Registers the `push` module as the route `push`, behind its guard.
 *
 * @param {PushModule} module - The `push` module.
 * @param {RouteGuard<Wallet>} guard - Gives the wallet whose settings name the Queue Service.
 *
 * @returns {CommandRoute} The route, with its summary and its help.
 */
export function createPushRoute(module: PushModule, guard: RouteGuard<Wallet>): CommandRoute {
  return guardRoute(guard, {
    kind: 'command',
    names: ['push'],
    summary: PUSH_MESSAGES.summary,
    help: PUSH_MESSAGES.help,
    check: module.check,
    run: module.run,
  });
}
