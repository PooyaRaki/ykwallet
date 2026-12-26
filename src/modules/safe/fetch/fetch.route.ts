import { guardRoute } from '#src/core/router/guard-route.ts';
import type { Loader } from '#src/shared/async/async.types.ts';
import type { Wallet } from '#src/core/wallet/wallet.types.ts';
import { routeOptions } from '#src/core/router/route-options.ts';
import type { FetchModule } from '#src/modules/safe/fetch/fetch.types.ts';
import { FETCH_MESSAGES } from '#src/modules/safe/fetch/fetch.messages.ts';
import { FETCH_OPTIONS } from '#src/modules/safe/fetch/fetch.constants.ts';
import type { RouteGuard, CommandRoute } from '#src/core/router/router.types.ts';

/**
 * Registers the `fetch` module as the route `fetch`, behind its guard.
 *
 * @param {Loader<FetchModule>} load - Loads the `fetch` module.
 * @param {Loader<RouteGuard<Wallet>>} loadGuard - Loads the guard, which gives the wallet whose settings name the Transaction Service.
 *
 * @returns {CommandRoute} The route, with its summary and its help.
 */
export function createFetchRoute(load: Loader<FetchModule>, loadGuard: Loader<RouteGuard<Wallet>>): CommandRoute {
  return guardRoute(loadGuard, {
    kind: 'command',
    summary: FETCH_MESSAGES.summary,
    help: FETCH_MESSAGES.help,
    options: routeOptions(FETCH_OPTIONS, FETCH_MESSAGES.options),
    load,
  });
}
