import { guardRoute } from '#src/core/router/guard-route.ts';
import type { Loader } from '#src/shared/async/async.types.ts';
import type { BitcoinWallet } from '#src/core/wallet/wallet.types.ts';
import type { RouteGuard, CommandRoute } from '#src/core/router/router.types.ts';
import type { BtcAddressModule } from '#src/modules/btc/address/address.types.ts';
import { BTC_ADDRESS_MESSAGES } from '#src/modules/btc/address/address.messages.ts';

/**
 * Registers the `btc address` module as the route `address` of the `btc` group, behind its guard.
 *
 * @param {Loader<BtcAddressModule>} load - Loads the `btc address` module.
 * @param {Loader<RouteGuard<BitcoinWallet>>} loadGuard - Loads the guard, which gives the wallet whose address is proven.
 *
 * @returns {CommandRoute} The route, with its summary and help.
 */
export function createBtcAddressRoute(
  load: Loader<BtcAddressModule>,
  loadGuard: Loader<RouteGuard<BitcoinWallet>>,
): CommandRoute {
  return guardRoute(loadGuard, {
    kind: 'command',
    summary: BTC_ADDRESS_MESSAGES.summary,
    help: BTC_ADDRESS_MESSAGES.help,
    load,
  });
}
