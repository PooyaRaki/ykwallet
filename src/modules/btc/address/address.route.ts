import { guardRoute } from '#src/core/router/guard-route.ts';
import type { BitcoinWallet } from '#src/core/wallet/wallet.types.ts';
import type { RouteGuard, CommandRoute } from '#src/core/router/router.types.ts';
import type { BtcAddressModule } from '#src/modules/btc/address/address.types.ts';
import { BTC_ADDRESS_MESSAGES } from '#src/modules/btc/address/address.messages.ts';

/**
 * Registers the `btc address` module as the route `address` of the `btc` group, behind its guard.
 *
 * @param {BtcAddressModule} module - The `btc address` module.
 * @param {RouteGuard<BitcoinWallet>} guard - Gives the wallet whose address is proven.
 *
 * @returns {CommandRoute} The route, with its summary and help.
 */
export function createBtcAddressRoute(module: BtcAddressModule, guard: RouteGuard<BitcoinWallet>): CommandRoute {
  return guardRoute(guard, {
    kind: 'command',
    names: ['address'],
    summary: BTC_ADDRESS_MESSAGES.summary,
    help: BTC_ADDRESS_MESSAGES.help,
    check: module.check,
    run: module.run,
  });
}
