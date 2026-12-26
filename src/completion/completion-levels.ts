import { isFlagRoute } from '#src/core/router/flag-route.ts';
import type { Route, RouteEntry } from '#src/core/router/router.types.ts';
import type { Suggestion, CompletionLevel } from '#src/completion/completion.types.ts';

/**
 * Turns routes into suggestions.
 *
 * @param {readonly RouteEntry[]} routes - The routes.
 *
 * @returns {Promise<Suggestion[]>} Every name of every route, with the route's summary.
 */
async function suggestionsOf(routes: readonly RouteEntry[]): Promise<Suggestion[]> {
  const suggestions = await Promise.all(
    routes.map(async ({ names, load }) => {
      const { summary }: Route = await load();
      return names.map((word) => ({ word, summary }));
    }),
  );
  return suggestions.flat();
}

/**
 * Lists a route and every route below it, except the flag routes: nothing may follow those.
 *
 * @param {RouteEntry} entry - The route's entry.
 * @param {readonly string[]} parent - The path of the level it sits at.
 * @param {readonly Suggestion[]} help - The help flags, which every path takes.
 *
 * @returns {Promise<CompletionLevel[]>} One level for each name of the route, each followed by the levels below it.
 */
async function levelsBelow(
  entry: RouteEntry,
  parent: readonly string[],
  help: readonly Suggestion[],
): Promise<CompletionLevel[]> {
  const route: Route = await entry.load();
  const levels: CompletionLevel[] = [];
  for (const name of entry.names) {
    const path = [...parent, name];
    if (route.kind === 'command') {
      levels.push({ path, commands: [], options: route.options ?? [], general: help, words: route.words ?? [] });
    } else {
      levels.push({ path, commands: await suggestionsOf(route.children), options: [], general: help, words: [] });
      const below = await Promise.all(route.children.map((child) => levelsBelow(child, path, help)));
      levels.push(...below.flat());
    }
  }
  return levels;
}

/**
 * Flattens the route tree into what may follow each path.
 *
 * @param {readonly RouteEntry[]} routes - The top-level routes.
 *
 * @returns {Promise<CompletionLevel[]>} The top level, then every group and command, each before what is below it.
 */
export async function completionLevels(routes: readonly RouteEntry[]): Promise<CompletionLevel[]> {
  const flags = routes.filter(isFlagRoute);
  const commands = routes.filter((route) => !isFlagRoute(route));
  // As in the overview of a group: only the help flags work below the top.
  const help = await suggestionsOf(flags.filter((entry) => 'isHelp' in entry));
  const top: CompletionLevel = {
    path: [],
    commands: await suggestionsOf(commands),
    options: [],
    general: await suggestionsOf(flags),
    words: [],
  };
  const below = await Promise.all(commands.map((entry) => levelsBelow(entry, [], help)));
  return [top, ...below.flat()];
}
