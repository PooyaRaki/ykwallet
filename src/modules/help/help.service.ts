import { isFlagRoute } from '#src/core/router/flag-route.ts';
import { unknownWord } from '#src/core/router/unknown-word.ts';
import { resolveRoute } from '#src/core/router/resolve-route.ts';
import { HELP_MESSAGES } from '#src/modules/help/help.messages.ts';
import type { RouteEntry, RouteFound } from '#src/core/router/router.types.ts';
import type { OptionSummary, CommandSummary } from '#src/modules/help/help.types.ts';

/**
 * Lists the command routes of one level, for "Commands".
 *
 * @param {readonly RouteEntry[]} routes - The routes of that level.
 *
 * @returns {Promise<CommandSummary[]>} Each route that is not a flag, by its first name.
 */
async function commandSummaries(routes: readonly RouteEntry[]): Promise<CommandSummary[]> {
  const commands = routes.filter((entry) => !isFlagRoute(entry));
  return await Promise.all(
    commands.map(async ({ names, load }) => ({ name: names.slice(0, 1).join(''), summary: (await load()).summary })),
  );
}

/**
 * Lists the flag routes for "Options".
 *
 * @param {readonly RouteEntry[]} routes - The flag routes to list.
 *
 * @returns {Promise<OptionSummary[]>} Each route's names and summary.
 */
async function optionSummaries(routes: readonly RouteEntry[]): Promise<OptionSummary[]> {
  return await Promise.all(routes.map(async ({ names, load }) => ({ names, summary: (await load()).summary })));
}

/**
 * Finds the route a help path names.
 *
 * @param {readonly RouteEntry[]} routes - The top-level routes.
 * @param {readonly string[]} path - The path asked about, as typed.
 *
 * @returns {Promise<RouteFound>} The route the whole path reaches; `undefined` as its route for an empty path.
 * @throws {Error} For a word that names nothing at its level, or words after a command.
 */
async function findHelpRoute(routes: readonly RouteEntry[], path: readonly string[]): Promise<RouteFound> {
  const match = await resolveRoute(routes, path);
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
 * the help flags alone, since the other flags work only at the top. An overview loads the routes of its level, for their
 * summaries, and none of their commands.
 *
 * @param {readonly RouteEntry[]} routes - The top-level routes.
 * @param {readonly string[]} path - The path asked about, as typed.
 *
 * @returns {Promise<string>} The help text, without a final newline.
 * @throws {Error} For a word that names nothing at its level, words after a command, or a route without help.
 */
export async function describeRoute(routes: readonly RouteEntry[], path: readonly string[]): Promise<string> {
  const match = await findHelpRoute(routes, path);
  const flags = routes.filter(isFlagRoute);
  if (match.route === undefined) {
    return HELP_MESSAGES.overview([], await commandSummaries(routes), await optionSummaries(flags));
  }
  if (match.route.kind === 'group') {
    const options = await optionSummaries(flags.filter((entry) => 'isHelp' in entry));
    return HELP_MESSAGES.overview(match.path, await commandSummaries(match.route.children), options);
  }
  if (match.route.help === undefined) {
    throw unknownWord(match.path.at(-1) ?? '', match.path.slice(0, -1));
  }
  return match.route.help;
}
