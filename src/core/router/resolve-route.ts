import type { Route, RouteEntry, RouteFound, RouteMatch } from '#src/core/router/router.types.ts';

/**
 * Reads one typed word at the level below the route reached so far.
 *
 * @param {RouteFound} reached - The route reached so far (none, or a group), its path, and the words not read yet.
 * @param {string} word - The next typed word.
 * @param {readonly RouteEntry[]} routes - The top-level routes, the level when no route was reached yet.
 *
 * @returns {Promise<RouteMatch>} The route the word names, one level deeper; or the word, when it names nothing there.
 */
async function readWord(reached: RouteFound, word: string, routes: readonly RouteEntry[]): Promise<RouteMatch> {
  const level = reached.route?.kind === 'group' ? reached.route.children : routes;
  const entry = level.find((candidate) => candidate.names.includes(word));
  if (entry === undefined) {
    return { kind: 'unknown', word, path: reached.path };
  }
  const route: Route = await entry.load();
  return { kind: 'found', route, path: [...reached.path, word], rest: reached.rest.slice(1) };
}

/**
 * Walks typed words down the route tree, one level per word, until it reaches a command or runs out of words. Each
 * word must be a name at its level. Only the routes the words reach are loaded.
 *
 * @param {readonly RouteEntry[]} routes - The top-level routes.
 * @param {readonly string[]} words - The typed words.
 *
 * @returns {Promise<RouteMatch>} The deepest route reached, its path and the words after it; or the first word that named
 * nothing, with the path of its level.
 */
export async function resolveRoute(routes: readonly RouteEntry[], words: readonly string[]): Promise<RouteMatch> {
  let match: RouteMatch = { kind: 'found', route: undefined, path: [], rest: words };
  for (const word of words) {
    if (match.kind === 'unknown' || match.route?.kind === 'command') {
      break;
    }
    match = await readWord(match, word, routes);
  }
  return match;
}
