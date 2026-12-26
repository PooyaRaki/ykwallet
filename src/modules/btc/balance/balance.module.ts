import type { BitcoinWallet } from '#src/core/wallet/wallet.types.ts';
import { runBtcBalanceCommand, parseBtcBalanceArguments } from '#src/modules/btc/balance/balance.command.ts';
import type { BtcBalanceModule, BtcBalanceModuleDependencies } from '#src/modules/btc/balance/balance.types.ts';

/**
 * Builds the `btc balance` module: its command, bound to its dependencies.
 *
 * @param {BtcBalanceModuleDependencies} deps - Stdout and the network.
 *
 * @returns {BtcBalanceModule} The command, ready for its route.
 */
export function createBtcBalanceModule(deps: BtcBalanceModuleDependencies): BtcBalanceModule {
  return {
    run: (_args: readonly string[], wallet: BitcoinWallet): Promise<void> => runBtcBalanceCommand(wallet, deps),
    check: (args: readonly string[]): void => {
      parseBtcBalanceArguments(args);
    },
  };
}
