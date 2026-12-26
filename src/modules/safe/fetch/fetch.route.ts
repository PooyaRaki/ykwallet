import { guardRoute } from '#src/core/router/guard-route.ts';
import type { CardAccess } from '#src/core/guard/guard.types.ts';
import { routeOptions } from '#src/core/router/route-options.ts';
import type { FetchModule } from '#src/modules/safe/fetch/fetch.types.ts';
import { FETCH_MESSAGES } from '#src/modules/safe/fetch/fetch.messages.ts';
import { FETCH_OPTIONS } from '#src/modules/safe/fetch/fetch.constants.ts';
import type { RouteGuard, CommandRoute } from '#src/core/router/router.types.ts';

/**
 * Registers the `fetch` module as the route `fetch`, behind the PIN guard.
 *
 * @param {FetchModule} module - The `fetch` module.
 * @param {RouteGuard<CardAccess>} guard - Unlocks the YubiKey whose configuration names the Transaction Service.
 *
 * @returns {CommandRoute} The route, with its summary and its help.
 */
export function createFetchRoute(module: FetchModule, guard: RouteGuard<CardAccess>): CommandRoute {
  return guardRoute(guard, {
    kind: 'command',
    names: ['fetch'],
    summary: FETCH_MESSAGES.summary,
    help: FETCH_MESSAGES.help,
    options: routeOptions(FETCH_OPTIONS, FETCH_MESSAGES.options),
    check: module.check,
    run: module.run,
  });
}
