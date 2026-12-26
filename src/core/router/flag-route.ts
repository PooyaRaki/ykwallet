import type { RouteEntry } from '#src/core/router/router.types.ts';

/**
 * Tells whether a route is reached by flags (`-h`, `--help`) rather than by a command word.
 *
 * @param {Pick<RouteEntry, 'names'>} route - The route's entry.
 *
 * @returns {boolean} `true` when every one of its names starts with `-`.
 */
export function isFlagRoute(route: Pick<RouteEntry, 'names'>): boolean {
  return route.names.every((name) => name.startsWith('-'));
}
