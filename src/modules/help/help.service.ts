import { isFlagRoute } from '#src/core/router/flag-route.ts';
import { unknownWord } from '#src/core/router/unknown-word.ts';
import { resolveRoute } from '#src/core/router/resolve-route.ts';
import { HELP_MESSAGES } from '#src/modules/help/help.messages.ts';
import type { Route, RouteFound } from '#src/core/router/router.types.ts';
import type { OptionSummary, CommandSummary } from '#src/modules/help/help.types.ts';

/**
 * Lists the command routes of one level, for "Commands".
 *
 * @param {readonly Route[]} routes - The routes of that level.
 *
 * @returns {CommandSummary[]} Each route that is not a flag, by its first name.
 */
function commandSummaries(routes: readonly Route[]): CommandSummary[] {
  return routes
    .filter((route) => !isFlagRoute(route))
    .map((route) => ({ name: route.names[0] ?? '', summary: route.summary }));
}

/**
 * Lists the flag routes for "Options".
 *
 * @param {readonly Route[]} routes - The flag routes to list.
 *
 * @returns {OptionSummary[]} Each route's names and summary.
 */
function optionSummaries(routes: readonly Route[]): OptionSummary[] {
  return routes.map((route) => ({ names: route.names, summary: route.summary }));
}

/**
 * Finds the route a help path names.
 *
 * @param {readonly Route[]} routes - The top-level routes.
 * @param {readonly string[]} path - The path asked about, as typed.
 *
 * @returns {RouteFound} The route the whole path reaches; `undefined` as its route for an empty path.
 * @throws {Error} For a word that names nothing at its level, or words after a command.
 */
function findHelpRoute(routes: readonly Route[], path: readonly string[]): RouteFound {
  const match = resolveRoute(routes, path);
  if (match.kind === 'unknown') {
    throw unknownWord(match.word, match.path);
  }
  const [extra] = match.rest;
  if (extra !== undefined) {
    throw unknownWord(extra, match.path);
  }
  return match;
}

/**
 * Builds the help text of a path: the top overview, a group's overview, or a command's help. A group's options are
 * the help flags alone, since the other flags work only at the top.
 *
 * @param {readonly Route[]} routes - The top-level routes.
 * @param {readonly string[]} path - The path asked about, as typed.
 *
 * @returns {string} The help text, without a final newline.
 * @throws {Error} For a word that names nothing at its level, words after a command, or a route without help.
 */
export function describeRoute(routes: readonly Route[], path: readonly string[]): string {
  const match = findHelpRoute(routes, path);
  const flags = routes.filter(isFlagRoute);
  if (match.route === undefined) {
    return HELP_MESSAGES.overview([], commandSummaries(routes), optionSummaries(flags));
  }
  if (match.route.kind === 'group') {
    const help = flags.filter((route) => route.kind === 'command' && route.help === undefined);
    return HELP_MESSAGES.overview(match.path, commandSummaries(match.route.children), optionSummaries(help));
  }
  if (match.route.help === undefined) {
    throw unknownWord(match.path.at(-1) ?? '', match.path.slice(0, -1));
  }
  return match.route.help;
}
