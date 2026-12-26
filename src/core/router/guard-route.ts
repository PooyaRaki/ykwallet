import type { RouteGuard, CommandRoute, GuardedRoute } from '#src/core/router/router.types.ts';

/**
 * Attaches a guard to a route, as Nest's `@UseGuards` does. The command then runs only once the guard lets it, with the
 * context the guard gives, and needs no check of its own.
 *
 * @param {RouteGuard<Context>} guard - What stands in front of the command.
 * @param {GuardedRoute<Context>} route - The route of a command that needs that context.
 *
 * @returns {CommandRoute} The route, ready for the route tree.
 */
export function guardRoute<Context>(guard: RouteGuard<Context>, route: GuardedRoute<Context>): CommandRoute {
  return { ...route, isGuarded: true, run: (args: readonly string[]): Promise<number> => guard.run(args, route) };
}
