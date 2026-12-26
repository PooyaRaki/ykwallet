import { guardRoute } from '#src/core/router/guard-route.ts';
import type { Loader } from '#src/shared/async/async.types.ts';
import type { BitcoinWallet } from '#src/core/wallet/wallet.types.ts';
import type { RouteGuard, CommandRoute } from '#src/core/router/router.types.ts';
import type { BtcBalanceModule } from '#src/modules/btc/balance/balance.types.ts';
import { BTC_BALANCE_MESSAGES } from '#src/modules/btc/balance/balance.messages.ts';

/**
 * Registers the `btc balance` module as the route `balance` of the `btc` group, behind its guard.
 *
 * @param {Loader<BtcBalanceModule>} load - Loads the `btc balance` module.
 * @param {Loader<RouteGuard<BitcoinWallet>>} loadGuard - Loads the guard, which gives the wallet whose address is looked up.
 *
 * @returns {CommandRoute} The route, with its summary and its help.
 */
export function createBtcBalanceRoute(
  load: Loader<BtcBalanceModule>,
  loadGuard: Loader<RouteGuard<BitcoinWallet>>,
): CommandRoute {
  return guardRoute(loadGuard, {
    kind: 'command',
    summary: BTC_BALANCE_MESSAGES.summary,
    help: BTC_BALANCE_MESSAGES.help,
    load,
  });
}
