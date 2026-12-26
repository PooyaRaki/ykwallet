import type { Loader } from '#src/shared/async/async.types.ts';
import type { RouteGuard, CommandRoute, GuardedRoute } from '#src/core/router/router.types.ts';

/**
 * Attaches a guard to a route, as Nest's `@UseGuards` does. The command then runs only once the guard lets it, with the
 * context the guard gives, and needs no check of its own. The guard and the command load when the command runs, both
 * before the guard starts, so none of this project's code is left to load while a card is open.
 *
 * @param {Loader<RouteGuard<Context>>} loadGuard - Loads what stands in front of the command.
 * @param {GuardedRoute<Context>} route - The route of a command that needs that context.
 *
 * @returns {CommandRoute} The route, ready for the route tree.
 */
export function guardRoute<Context>(
  loadGuard: Loader<RouteGuard<Context>>,
  route: GuardedRoute<Context>,
): CommandRoute {
  const { load, ...described } = route;
  return {
    ...described,
    isGuarded: true,
    run: async (args: readonly string[]): Promise<number> => {
      const [guard, command] = await Promise.all([loadGuard(), load()]);
      return await guard.run(args, command);
    },
  };
}
