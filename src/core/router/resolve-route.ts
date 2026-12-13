import { z } from 'zod';
import { unknownWord } from '#src/core/router/unknown-word.ts';
import type { Route, RouteMatch } from '#src/core/router/router.types.ts';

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
  const path: string[] = [];
  let level: readonly Route[] = routes;
  let route: Route | undefined;
  for (const word of words) {
    if (route?.kind === 'command') {
      break;
    }
    const next = levelSchema(level, path).safeParse(word);
    if (!next.success) {
      return { kind: 'unknown', word, path };
    }
    route = next.data;
    level = route.kind === 'group' ? route.children : [];
    path.push(word);
  }
  return { kind: 'found', route, path, rest: words.slice(path.length) };
}
