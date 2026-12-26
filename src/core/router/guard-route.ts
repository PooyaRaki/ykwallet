import type { RouteGuard, CommandRoute, GuardedRoute } from '#src/core/router/router.types.ts';

/**
 * Attaches a guard to a route, as Nest's `@UseGuards` does. The command then runs only once the guard lets it, with the
 * access the guard gives, and needs no check of its own.
 *
 * @param {RouteGuard<Access>} guard - What stands in front of the command.
 * @param {GuardedRoute<Access>} route - The route of a command that needs that access.
 *
 * @returns {CommandRoute} The route, ready for the route tree.
 */
export function guardRoute<Access>(guard: RouteGuard<Access>, route: GuardedRoute<Access>): CommandRoute {
  return { ...route, isGuarded: true, run: (args: readonly string[]): Promise<number> => guard.run(args, route) };
}
