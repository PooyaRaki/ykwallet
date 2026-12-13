import type { CommandRoute } from '#src/core/router/router.types.ts';
import type { FetchModule } from '#src/modules/safe/fetch/fetch.types.ts';
import { FETCH_MESSAGES } from '#src/modules/safe/fetch/fetch.messages.ts';

/**
 * Registers the `fetch` module as the route `fetch`.
 *
 * @param {FetchModule} module - The `fetch` module.
 *
 * @returns {CommandRoute} The route, with its summary and help.
 */
export function createFetchRoute(module: FetchModule): CommandRoute {
  return {
    kind: 'command',
    names: ['fetch'],
    summary: FETCH_MESSAGES.summary,
    help: FETCH_MESSAGES.help,
    check: module.check,
    run: module.run,
  };
}
