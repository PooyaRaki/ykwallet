import { guardRoute } from '#src/core/router/guard-route.ts';
import type { Loader } from '#src/shared/async/async.types.ts';
import type { Wallet } from '#src/core/wallet/wallet.types.ts';
import { CONFIG_COMMAND_NAMES } from '#src/modules/config/config.constants.ts';
import type { ConfigCommandsModule } from '#src/modules/config/config.types.ts';
import { CONFIG_COMMAND_MESSAGES } from '#src/modules/config/config.messages.ts';
import type { Route, GroupRoute, RouteGuard, CommandRoute, ContextCommand } from '#src/core/router/router.types.ts';

/**
 * Registers the command `api-key` of the group `config`, behind its guard.
 *
 * @param {Loader<ConfigCommandsModule>} load - Loads the `config` module.
 * @param {Loader<RouteGuard<Wallet>>} loadGuard - Loads the guard, which gives the wallet whose settings are changed.
 *
 * @returns {CommandRoute} The route, with its summary and its help.
 */
function createApiKeyRoute(load: Loader<ConfigCommandsModule>, loadGuard: Loader<RouteGuard<Wallet>>): CommandRoute {
  return guardRoute(loadGuard, {
    kind: 'command',
    summary: CONFIG_COMMAND_MESSAGES.apiKeySummary,
    help: CONFIG_COMMAND_MESSAGES.apiKeyHelp,
    load: async (): Promise<ContextCommand<Wallet>> => (await load()).apiKey,
  });
}

/**
 * Registers the `ykwallet config` module as the group `config`, holding its one command.
 *
 * @param {Loader<ConfigCommandsModule>} load - Loads the `config` module.
 * @param {Loader<RouteGuard<Wallet>>} loadGuard - Loads the guard, which gives the wallet whose settings are changed.
 *
 * @returns {GroupRoute} The group: `config api-key`.
 */
export function createConfigRoute(
  load: Loader<ConfigCommandsModule>,
  loadGuard: Loader<RouteGuard<Wallet>>,
): GroupRoute {
  return {
    kind: 'group',
    summary: CONFIG_COMMAND_MESSAGES.summary,
    children: [
      {
        names: [CONFIG_COMMAND_NAMES.apiKey],
        load: (): Promise<Route> => Promise.resolve(createApiKeyRoute(load, loadGuard)),
      },
    ],
  };
}
