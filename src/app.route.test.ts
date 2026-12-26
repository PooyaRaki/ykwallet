import { expect, describe, test as it } from 'vitest';
import { completionRoutes } from '#src/completion/completion-routes.ts';
import type { Route, RouteEntry, CommandRoute } from '#src/core/router/router.types.ts';

/**
 * Lists every command below some routes.
 *
 * @param {readonly RouteEntry[]} routes - The routes of one level.
 * @param {readonly string[]} [path] - The words that reach the level.
 *
 * @returns {Promise<{ path: string; route: CommandRoute }[]>} Each command with the words that reach it.
 */
async function commandsOf(
  routes: readonly RouteEntry[],
  path: readonly string[] = [],
): Promise<{ path: string; route: CommandRoute }[]> {
  const commands = await Promise.all(
    routes.map(async ({ names, load }) => {
      const route: Route = await load();
      const words = [...path, names.at(-1) ?? ''];
      return route.kind === 'group' ? await commandsOf(route.children, words) : [{ path: words.join(' '), route }];
    }),
  );
  return commands.flat();
}

describe('createAppRoutes', () => {
  it('puts the PIN guard in front of every command, except those that must run without the PIN', async () => {
    const commands = await commandsOf(completionRoutes());
    const unguarded = commands.filter(({ route }) => route.isGuarded !== true).map(({ path }) => path);
    expect(unguarded).toStrictEqual(['setup', 'update', 'completion install', '--help', '--version']);
  });
});
