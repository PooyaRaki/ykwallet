import { z } from 'zod';
import { unknownWord } from '#src/core/router/unknown-word.ts';
import type { Route, RouteFound, RouteMatch } from '#src/core/router/router.types.ts';

/**
 * Builds the schema for one word at one level of the tree: it accepts a name of one of the routes there and turns it
 * into that route.
 *
 * @param {readonly Route[]} routes - The routes at this level.
 * @param {readonly string[]} path - The path of this level, for the error.
 *
 * @returns {z.ZodType<Route, string>} The schema.
 */
function levelSchema(routes: readonly Route[], path: readonly string[]): z.ZodType<Route, string> {
  return z.string().transform((word, context) => {
    const route = routes.find((candidate) => candidate.names.includes(word));
    if (route === undefined) {
      context.addIssue({ code: 'custom', message: unknownWord(word, path).message });
      return z.NEVER;
    }
    return route;
  });
}

/**
 * Reads one typed word at the level below the route reached so far.
 *
 * @param {RouteFound} reached - The route reached so far (none, or a group), its path, and the words not read yet.
 * @param {string} word - The next typed word.
 * @param {readonly Route[]} routes - The top-level routes, the level when no route was reached yet.
 *
 * @returns {RouteMatch} The route the word names, one level deeper; or the word, when it names nothing there.
 */
function readWord(reached: RouteFound, word: string, routes: readonly Route[]): RouteMatch {
  const level = reached.route?.kind === 'group' ? reached.route.children : routes;
  const next = levelSchema(level, reached.path).safeParse(word);
  if (!next.success) {
    return { kind: 'unknown', word, path: reached.path };
  }
  return { kind: 'found', route: next.data, path: [...reached.path, word], rest: reached.rest.slice(1) };
}

/**
 * Walks typed words down the route tree, one level per word, until it reaches a command or runs out of words. Each
 * word is validated against the names of its level.
 *
 * @param {readonly Route[]} routes - The top-level routes.
 * @param {readonly string[]} words - The typed words.
 *
 * @returns {RouteMatch} The deepest route reached, its path and the words after it; or the first word that named
 * nothing, with the path of its level.
 */
export function resolveRoute(routes: readonly Route[], words: readonly string[]): RouteMatch {
  let match: RouteMatch = { kind: 'found', route: undefined, path: [], rest: words };
  for (const word of words) {
    if (match.kind === 'unknown' || match.route?.kind === 'command') {
      break;
    }
    match = readWord(match, word, routes);
  }
  return match;
}
