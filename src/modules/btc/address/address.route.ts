import type { CommandRoute } from '#src/core/router/router.types.ts';
import type { BtcAddressModule } from '#src/modules/btc/address/address.types.ts';
import { BTC_ADDRESS_MESSAGES } from '#src/modules/btc/address/address.messages.ts';

/**
 * Registers the `btc address` module as the route `address` of the `btc` group. It runs in both modes: it contacts no
 * server.
 *
 * @param {BtcAddressModule} module - The `btc address` module.
 *
 * @returns {CommandRoute} The route, with its summary and help.
 */
export function createBtcAddressRoute(module: BtcAddressModule): CommandRoute {
  return {
    kind: 'command',
    names: ['address'],
    summary: BTC_ADDRESS_MESSAGES.summary,
    help: BTC_ADDRESS_MESSAGES.help,
    check: module.check,
    run: module.run,
  };
}
