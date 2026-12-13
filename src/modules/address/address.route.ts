import type { CommandRoute } from '#src/core/router/router.types.ts';
import type { AddressModule } from '#src/modules/address/address.types.ts';
import { ADDRESS_MESSAGES } from '#src/modules/address/address.messages.ts';

/**
 * Registers the `address` module as the route `address`.
 *
 * @param {AddressModule} module - The `address` module.
 *
 * @returns {CommandRoute} The route, with its summary and help.
 */
export function createAddressRoute(module: AddressModule): CommandRoute {
  return {
    kind: 'command',
    names: ['address'],
    summary: ADDRESS_MESSAGES.summary,
    help: ADDRESS_MESSAGES.help,
    check: module.check,
    run: module.run,
  };
}
