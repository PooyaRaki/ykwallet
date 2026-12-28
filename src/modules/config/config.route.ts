import { guardRoute } from '#src/core/router/guard-route.ts';
import type { Loader } from '#src/shared/async/async.types.ts';
import type { Wallet, BlockedWallet } from '#src/core/wallet/wallet.types.ts';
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
 * Registers the command `unblock-pin` of the group `config`, behind its guard.
 *
 * @param {Loader<ConfigCommandsModule>} load - Loads the `config` module.
 * @param {Loader<RouteGuard<BlockedWallet>>} loadGuard - Loads the guard, which gives the wallet with the blocked PIN.
 *
 * @returns {CommandRoute} The route, with its summary and its help.
 */
function createUnblockPinRoute(
  load: Loader<ConfigCommandsModule>,
  loadGuard: Loader<RouteGuard<BlockedWallet>>,
): CommandRoute {
  return guardRoute(loadGuard, {
    kind: 'command',
    summary: CONFIG_COMMAND_MESSAGES.unblockPinSummary,
    help: CONFIG_COMMAND_MESSAGES.unblockPinHelp,
    load: async (): Promise<ContextCommand<BlockedWallet>> => (await load()).unblockPin,
  });
}

/**
 * Registers the `ykwallet config` module as the group `config`, holding its commands.
 *
 * @param {Loader<ConfigCommandsModule>} load - Loads the `config` module.
 * @param {Loader<RouteGuard<Wallet>>} loadGuard - Loads the guard, which gives the wallet whose settings are changed.
 * @param {Loader<RouteGuard<BlockedWallet>>} loadBlockedPin - Loads the guard of a YubiKey whose user PIN is blocked.
 *
 * @returns {GroupRoute} The group: `config api-key` and `config unblock-pin`.
 */
export function createConfigRoute(
  load: Loader<ConfigCommandsModule>,
  loadGuard: Loader<RouteGuard<Wallet>>,
  loadBlockedPin: Loader<RouteGuard<BlockedWallet>>,
): GroupRoute {
  return {
    kind: 'group',
    summary: CONFIG_COMMAND_MESSAGES.summary,
    children: [
      {
        names: [CONFIG_COMMAND_NAMES.apiKey],
        load: (): Promise<Route> => Promise.resolve(createApiKeyRoute(load, loadGuard)),
      },
      {
        names: [CONFIG_COMMAND_NAMES.unblockPin],
        load: (): Promise<Route> => Promise.resolve(createUnblockPinRoute(load, loadBlockedPin)),
      },
    ],
  };
}
