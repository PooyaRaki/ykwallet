import { runAddressCommand, parseAddressArguments } from '#src/modules/address/address.command.ts';
import type { AddressModule, AddressModuleDependencies } from '#src/modules/address/address.types.ts';

/**
 * Builds the address module: the `ykwallet address` command, bound to its dependencies.
 *
 * @param {AddressModuleDependencies} deps - The streams, signals, the YubiKey module and the random source.
 *
 * @returns {AddressModule} The command, ready to register as a route.
 */
export function createAddressModule(deps: AddressModuleDependencies): AddressModule {
  return {
    run: (args: readonly string[]): Promise<number> => runAddressCommand(args, deps),
    check: (args: readonly string[]): void => {
      parseAddressArguments(args);
    },
  };
}
