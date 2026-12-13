import type { Route } from '#src/core/router/router.types.ts';

/**
 * Tells whether a route is reached by flags (`-h`, `--help`) rather than by a command word.
 *
 * @param {Route} route - The route.
 *
 * @returns {boolean} `true` when every one of its names starts with `-`.
 */
export function isFlagRoute(route: Route): boolean {
  return route.names.every((name) => name.startsWith('-'));
}
