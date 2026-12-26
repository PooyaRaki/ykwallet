import type { AddressWallet } from '#src/core/wallet/wallet.types.ts';
import { runAddressCommand, parseAddressArguments } from '#src/modules/address/address.command.ts';
import type { AddressModule, AddressModuleDependencies } from '#src/modules/address/address.types.ts';

/**
 * Builds the address module: the `ykwallet address` command, bound to its dependencies.
 *
 * @param {AddressModuleDependencies} deps - Stdout and the random source.
 *
 * @returns {AddressModule} The command, ready for its route.
 */
export function createAddressModule(deps: AddressModuleDependencies): AddressModule {
  return {
    run: (_args: readonly string[], wallet: AddressWallet): Promise<void> => runAddressCommand(wallet, deps),
    check: (args: readonly string[]): void => {
      parseAddressArguments(args);
    },
  };
}
