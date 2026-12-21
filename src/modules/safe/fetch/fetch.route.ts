import { MODE } from '#src/core/config/config.constants.ts';
import { routeOptions } from '#src/core/router/route-options.ts';
import type { CommandRoute } from '#src/core/router/router.types.ts';
import type { FetchModule } from '#src/modules/safe/fetch/fetch.types.ts';
import { FETCH_MESSAGES } from '#src/modules/safe/fetch/fetch.messages.ts';
import { FETCH_OPTIONS } from '#src/modules/safe/fetch/fetch.constants.ts';

/**
 * Registers the `fetch` module as the route `fetch`.
 *
 * @param {FetchModule} module - The `fetch` module.
 *
 * @returns {CommandRoute} The route, with its summary, its help and the mode it runs in (online only).
 */
export function createFetchRoute(module: FetchModule): CommandRoute {
  return {
    kind: 'command',
    names: ['fetch'],
    summary: FETCH_MESSAGES.summary,
    help: FETCH_MESSAGES.help,
    options: routeOptions(FETCH_OPTIONS, FETCH_MESSAGES.options),
    mode: MODE.ONLINE,
    check: module.check,
    run: module.run,
  };
}
