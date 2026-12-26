import { guardRoute } from '#src/core/router/guard-route.ts';
import type { AddressWallet } from '#src/core/wallet/wallet.types.ts';
import type { AddressModule } from '#src/modules/address/address.types.ts';
import { ADDRESS_MESSAGES } from '#src/modules/address/address.messages.ts';
import type { RouteGuard, CommandRoute } from '#src/core/router/router.types.ts';

/**
 * Registers the `address` module as the route `address`, behind its guard.
 *
 * @param {AddressModule} module - The `address` module.
 * @param {RouteGuard<AddressWallet>} guard - Gives the wallet whose address is proven.
 *
 * @returns {CommandRoute} The route, with its summary and help.
 */
export function createAddressRoute(module: AddressModule, guard: RouteGuard<AddressWallet>): CommandRoute {
  return guardRoute(guard, {
    kind: 'command',
    names: ['address'],
    summary: ADDRESS_MESSAGES.summary,
    help: ADDRESS_MESSAGES.help,
    check: module.check,
    run: module.run,
  });
}
