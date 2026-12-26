import { createAppRoutes } from '#src/app.route.ts';
import type { RouteEntry } from '#src/core/router/router.types.ts';

/**
 * Stands in for every loader of a module or a guard: completion reads only the names, summaries, options and words of
 * the routes.
 *
 * @throws {TypeError} Always: nothing here may run.
 */
function neverLoads(): never {
  throw new TypeError('The completion routes only describe the commands');
}

/**
 * Builds the route tree of the app without the app, to describe its commands. None of them can run.
 *
 * @returns {readonly RouteEntry[]} The top-level routes.
 */
export function completionRoutes(): readonly RouteEntry[] {
  return createAppRoutes(
    {
      setup: neverLoads,
      config: neverLoads,
      update: neverLoads,
      completion: neverLoads,
      address: neverLoads,
      safe: neverLoads,
      btc: neverLoads,
      help: neverLoads,
      version: neverLoads,
    },
    neverLoads,
  );
}
