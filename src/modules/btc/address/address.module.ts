import type { BitcoinWallet } from '#src/core/wallet/wallet.types.ts';
import { runBtcAddressCommand, parseBtcAddressArguments } from '#src/modules/btc/address/address.command.ts';
import type { BtcAddressModule, BtcAddressModuleDependencies } from '#src/modules/btc/address/address.types.ts';

/**
 * Builds the `btc address` module: its command, bound to its dependencies.
 *
 * @param {BtcAddressModuleDependencies} deps - Stdout and randomness.
 *
 * @returns {BtcAddressModule} The command, ready for its route.
 */
export function createBtcAddressModule(deps: BtcAddressModuleDependencies): BtcAddressModule {
  return {
    run: (_args: readonly string[], wallet: BitcoinWallet): Promise<void> => runBtcAddressCommand(wallet, deps),
    check: (args: readonly string[]): void => {
      parseBtcAddressArguments(args);
    },
  };
}
