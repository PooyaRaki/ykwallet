import type { ProofAccess } from '#src/core/guard/guard.types.ts';
import { runAddressCommand, parseAddressArguments } from '#src/modules/address/address.command.ts';
import type { AddressModule, AddressModuleDependencies } from '#src/modules/address/address.types.ts';

/**
 * Builds the address module: the `ykwallet address` command, bound to its dependencies.
 *
 * @param {AddressModuleDependencies} deps - Stdout and the random source.
 *
 * @returns {AddressModule} The command, ready for its guarded route.
 */
export function createAddressModule(deps: AddressModuleDependencies): AddressModule {
  return {
    run: (_args: readonly string[], access: ProofAccess): Promise<void> => runAddressCommand(access, deps),
    check: (args: readonly string[]): void => {
      parseAddressArguments(args);
    },
  };
}
