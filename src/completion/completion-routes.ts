import { createAppRoutes } from '#src/app.route.ts';
import type { Route } from '#src/core/router/router.types.ts';

/**
 * Builds the route tree of the app without the app: every command does nothing, since completion reads only the names,
 * summaries, options and words of the routes.
 *
 * @returns {readonly Route[]} The top-level routes.
 */
export function completionRoutes(): readonly Route[] {
  const command = { run: (): Promise<number> => Promise.resolve(0), check: (): void => undefined };
  return createAppRoutes({
    setup: command,
    mode: command,
    config: { encrypt: command, decrypt: command, apiKey: command },
    update: command,
    completion: command,
    address: command,
    safe: { fetch: command, sign: command, push: command },
    btc: { address: command, balance: command, send: command },
    help: command,
    version: command,
  });
}
