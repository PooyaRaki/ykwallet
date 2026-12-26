import type { RouteEntry } from '#src/core/router/router.types.ts';

/**
 * Loads the routes of one level, for a test to compare what an overview shows of them.
 *
 * @param {readonly RouteEntry[]} routes - The routes.
 *
 * @returns {Promise<(readonly [readonly string[], string])[]>} The names and the summary of each, in order.
 */
export async function namesAndSummaries(
  routes: readonly RouteEntry[],
): Promise<(readonly [readonly string[], string])[]> {
  return await Promise.all(routes.map(async ({ names, load }) => [names, (await load()).summary] as const));
}
