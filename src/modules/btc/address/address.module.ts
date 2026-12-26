import type { BitcoinAccess } from '#src/core/guard/guard.types.ts';
import { runBtcAddressCommand, parseBtcAddressArguments } from '#src/modules/btc/address/address.command.ts';
import type { BtcAddressModule, BtcAddressModuleDependencies } from '#src/modules/btc/address/address.types.ts';

/**
 * Builds the `btc address` module: its command, bound to its dependencies.
 *
 * @param {BtcAddressModuleDependencies} deps - Stdout, the configuration and randomness.
 *
 * @returns {BtcAddressModule} The command, ready for its guarded route.
 */
export function createBtcAddressModule(deps: BtcAddressModuleDependencies): BtcAddressModule {
  return {
    run: (_args: readonly string[], access: BitcoinAccess): Promise<void> => runBtcAddressCommand(access, deps),
    check: (args: readonly string[]): void => {
      parseBtcAddressArguments(args);
    },
  };
}
