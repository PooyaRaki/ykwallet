import { runBtcBalanceCommand, parseBtcBalanceArguments } from '#src/modules/btc/balance/balance.command.ts';
import type { BtcBalanceModule, BtcBalanceModuleDependencies } from '#src/modules/btc/balance/balance.types.ts';

/**
 * Builds the `btc balance` module: its command, bound to its dependencies.
 *
 * @param {BtcBalanceModuleDependencies} deps - The streams, signals, the YubiKey and config modules, and the network.
 *
 * @returns {BtcBalanceModule} The command, ready to register as a route.
 */
export function createBtcBalanceModule(deps: BtcBalanceModuleDependencies): BtcBalanceModule {
  return {
    run: (args: readonly string[]): Promise<number> => runBtcBalanceCommand(args, deps),
    check: (args: readonly string[]): void => {
      parseBtcBalanceArguments(args);
    },
  };
}
