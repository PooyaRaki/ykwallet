import { CLI_MESSAGES } from '#src/cli/cli.messages.ts';
import { isFlagRoute } from '#src/core/router/flag-route.ts';
import type { Route, CommandRoute } from '#src/core/router/router.types.ts';

/**
 * Finds the help route among the top-level routes: the flag route with no help text of its own. Its names are the help
 * flags, so the router keeps none of its own.
 *
 * @param {readonly Route[]} routes - The top-level routes.
 *
 * @returns {CommandRoute} The help route.
 * @throws {Error} If there is none, a wiring mistake.
 */
export function findHelpRoute(routes: readonly Route[]): CommandRoute {
  for (const route of routes) {
    if (route.kind === 'command' && route.help === undefined && isFlagRoute(route)) {
      return route;
    }
  }
  throw new Error(CLI_MESSAGES.noHelpRoute);
}
