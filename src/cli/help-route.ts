import { CLI_MESSAGES } from '#src/cli/cli.messages.ts';
import type { HelpEntry, RouteEntry } from '#src/core/router/router.types.ts';

/**
 * Finds the help route among the top-level routes. Its names are the help flags, so the router keeps none of its own.
 *
 * @param {readonly RouteEntry[]} routes - The top-level routes.
 *
 * @returns {HelpEntry} The entry of the help route.
 * @throws {Error} If there is none, a wiring mistake.
 */
export function findHelpRoute(routes: readonly RouteEntry[]): HelpEntry {
  for (const entry of routes) {
    if ('isHelp' in entry) {
      return entry;
    }
  }
  throw new Error(CLI_MESSAGES.noHelpRoute);
}
