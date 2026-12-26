import { guardRoute } from '#src/core/router/guard-route.ts';
import type { Loader } from '#src/shared/async/async.types.ts';
import type { Wallet } from '#src/core/wallet/wallet.types.ts';
import type { PushModule } from '#src/modules/safe/push/push.types.ts';
import { PUSH_MESSAGES } from '#src/modules/safe/push/push.messages.ts';
import type { RouteGuard, CommandRoute } from '#src/core/router/router.types.ts';

/**
 * Registers the `push` module as the route `push`, behind its guard.
 *
 * @param {Loader<PushModule>} load - Loads the `push` module.
 * @param {Loader<RouteGuard<Wallet>>} loadGuard - Loads the guard, which gives the wallet whose settings name the Queue Service.
 *
 * @returns {CommandRoute} The route, with its summary and its help.
 */
export function createPushRoute(load: Loader<PushModule>, loadGuard: Loader<RouteGuard<Wallet>>): CommandRoute {
  return guardRoute(loadGuard, {
    kind: 'command',
    summary: PUSH_MESSAGES.summary,
    help: PUSH_MESSAGES.help,
    load,
  });
}
