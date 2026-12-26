import type { BitcoinWallet } from '#src/core/wallet/wallet.types.ts';
import { runBtcSendCommand, parseBtcSendArguments } from '#src/modules/btc/send/send.command.ts';
import type { BtcSendModule, BtcSendModuleDependencies } from '#src/modules/btc/send/send.types.ts';

/**
 * Builds the `btc send` module: its command, bound to its dependencies.
 *
 * @param {BtcSendModuleDependencies} deps - Stdout and the network.
 *
 * @returns {BtcSendModule} The command, ready for its route.
 */
export function createBtcSendModule(deps: BtcSendModuleDependencies): BtcSendModule {
  return {
    run: (args: readonly string[], wallet: BitcoinWallet): Promise<void> => runBtcSendCommand(args, wallet, deps),
    check: (args: readonly string[]): void => {
      parseBtcSendArguments(args);
    },
  };
}
