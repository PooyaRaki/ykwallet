import { createAppRoutes } from '#src/app.route.ts';
import type { Route } from '#src/core/router/router.types.ts';

/**
 * Stands in for every function of a command or a guard: completion reads only the names, summaries, options and words
 * of the routes.
 *
 * @throws {TypeError} Always: nothing here may run.
 */
function neverRuns(): never {
  throw new TypeError('The completion routes only describe the commands');
}

/**
 * Builds the route tree of the app without the app, to describe its commands. None of them can run.
 *
 * @returns {readonly Route[]} The top-level routes.
 */
export function completionRoutes(): readonly Route[] {
  const command = { run: neverRuns, check: neverRuns };
  const guard = { run: neverRuns };
  return createAppRoutes(
    {
      setup: command,
      config: { apiKey: command },
      update: command,
      completion: command,
      address: command,
      safe: { fetch: command, sign: { ...command, choose: neverRuns }, push: command },
      btc: { address: command, balance: command, send: command },
      help: command,
      version: command,
    },
    { card: guard, proof: guard, bitcoin: guard, signer: (): typeof guard => guard },
  );
}
