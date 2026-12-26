import { guardRoute } from '#src/core/router/guard-route.ts';
import type { Loader } from '#src/shared/async/async.types.ts';
import type { AddressWallet } from '#src/core/wallet/wallet.types.ts';
import type { AddressModule } from '#src/modules/address/address.types.ts';
import { ADDRESS_MESSAGES } from '#src/modules/address/address.messages.ts';
import type { RouteGuard, CommandRoute } from '#src/core/router/router.types.ts';

/**
 * Registers the `address` module as the route `address`, behind its guard.
 *
 * @param {Loader<AddressModule>} load - Loads the `address` module.
 * @param {Loader<RouteGuard<AddressWallet>>} loadGuard - Loads the guard, which gives the wallet whose addresses are proven.
 *
 * @returns {CommandRoute} The route, with its summary and help.
 */
export function createAddressRoute(
  load: Loader<AddressModule>,
  loadGuard: Loader<RouteGuard<AddressWallet>>,
): CommandRoute {
  return guardRoute(loadGuard, {
    kind: 'command',
    summary: ADDRESS_MESSAGES.summary,
    help: ADDRESS_MESSAGES.help,
    load,
  });
}
