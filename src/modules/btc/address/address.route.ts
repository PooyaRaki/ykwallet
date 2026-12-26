import { guardRoute } from '#src/core/router/guard-route.ts';
import type { BitcoinAccess } from '#src/core/guard/guard.types.ts';
import type { RouteGuard, CommandRoute } from '#src/core/router/router.types.ts';
import type { BtcAddressModule } from '#src/modules/btc/address/address.types.ts';
import { BTC_ADDRESS_MESSAGES } from '#src/modules/btc/address/address.messages.ts';

/**
 * Registers the `btc address` module as the route `address` of the `btc` group, behind the PIN
 * guard.
 *
 * @param {BtcAddressModule} module - The `btc address` module.
 * @param {RouteGuard<BitcoinAccess>} guard - Unlocks the YubiKey whose address is proven.
 *
 * @returns {CommandRoute} The route, with its summary and help.
 */
export function createBtcAddressRoute(module: BtcAddressModule, guard: RouteGuard<BitcoinAccess>): CommandRoute {
  return guardRoute(guard, {
    kind: 'command',
    names: ['address'],
    summary: BTC_ADDRESS_MESSAGES.summary,
    help: BTC_ADDRESS_MESSAGES.help,
    check: module.check,
    run: module.run,
  });
}
