import { isFlagRoute } from '#src/core/router/flag-route.ts';
import type { Route } from '#src/core/router/router.types.ts';
import type { Suggestion, CompletionLevel } from '#src/completion/completion.types.ts';

/**
 * Turns routes into suggestions.
 *
 * @param {readonly Route[]} routes - The routes.
 *
 * @returns {Suggestion[]} Every name of every route, with the route's summary.
 */
function suggestionsOf(routes: readonly Route[]): Suggestion[] {
  return routes.flatMap((route) => route.names.map((word) => ({ word, summary: route.summary })));
}

/**
 * Lists a route and every route below it, except the flag routes: nothing may follow those.
 *
 * @param {Route} route - The route.
 * @param {readonly string[]} parent - The path of the level it sits at.
 * @param {readonly Suggestion[]} help - The help flags, which every path takes.
 *
 * @returns {CompletionLevel[]} One level for each name of the route, each followed by the levels below it.
 */
function levelsBelow(route: Route, parent: readonly string[], help: readonly Suggestion[]): CompletionLevel[] {
  return route.names.flatMap((name) => {
    const path = [...parent, name];
    if (route.kind === 'command') {
      return [{ path, commands: [], options: route.options ?? [], general: help, words: route.words ?? [] }];
    }
    const level = { path, commands: suggestionsOf(route.children), options: [], general: help, words: [] };
    return [level, ...route.children.flatMap((child) => levelsBelow(child, path, help))];
  });
}

/**
 * Flattens the route tree into what may follow each path.
 *
 * @param {readonly Route[]} routes - The top-level routes.
 *
 * @returns {CompletionLevel[]} The top level, then every group and command, each before what is below it.
 */
export function completionLevels(routes: readonly Route[]): CompletionLevel[] {
  const flags = routes.filter(isFlagRoute);
  const commands = routes.filter((route) => !isFlagRoute(route));
  // As in the overview of a group: only the help flags, whose route has no help of its own, work below the top.
  const help = suggestionsOf(flags.filter((route) => route.kind === 'command' && route.help === undefined));
  const top = { path: [], commands: suggestionsOf(commands), options: [], general: suggestionsOf(flags), words: [] };
  return [top, ...commands.flatMap((route) => levelsBelow(route, [], help))];
}
