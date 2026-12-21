import { runBtcAddressCommand, parseBtcAddressArguments } from '#src/modules/btc/address/address.command.ts';
import type { BtcAddressModule, BtcAddressModuleDependencies } from '#src/modules/btc/address/address.types.ts';

/**
 * Builds the `btc address` module: its command, bound to its dependencies.
 *
 * @param {BtcAddressModuleDependencies} deps - The streams, signals, the YubiKey and config modules, and randomness.
 *
 * @returns {BtcAddressModule} The command, ready to register as a route.
 */
export function createBtcAddressModule(deps: BtcAddressModuleDependencies): BtcAddressModule {
  return {
    run: (args: readonly string[]): Promise<number> => runBtcAddressCommand(args, deps),
    check: (args: readonly string[]): void => {
      parseBtcAddressArguments(args);
    },
  };
}
