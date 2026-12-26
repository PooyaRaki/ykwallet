import { expect, describe, test as it } from 'vitest';
import { completionRoutes } from '#src/completion/completion-routes.ts';
import type { Route, CommandRoute } from '#src/core/router/router.types.ts';

/**
 * Lists every command below some routes.
 *
 * @param {readonly Route[]} routes - The routes of one level.
 * @param {readonly string[]} [path] - The words that reach the level.
 *
 * @returns {{ path: string; route: CommandRoute }[]} Each command with the words that reach it.
 */
function commandsOf(routes: readonly Route[], path: readonly string[] = []): { path: string; route: CommandRoute }[] {
  return routes.flatMap((route: Route) => {
    const words = [...path, route.names.at(-1) ?? ''];
    return route.kind === 'group' ? commandsOf(route.children, words) : [{ path: words.join(' '), route }];
  });
}

describe('createAppRoutes', () => {
  it('puts the PIN guard in front of every command, except those that must run without the PIN', () => {
    const commands = commandsOf(completionRoutes());
    const unguarded = commands.filter(({ route }) => route.isGuarded !== true).map(({ path }) => path);
    expect(unguarded).toStrictEqual(['setup', 'update', 'completion install', '--help', '--version']);
  });
});
