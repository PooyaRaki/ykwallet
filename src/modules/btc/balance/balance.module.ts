import type { BitcoinAccess } from '#src/core/guard/guard.types.ts';
import { runBtcBalanceCommand, parseBtcBalanceArguments } from '#src/modules/btc/balance/balance.command.ts';
import type { BtcBalanceModule, BtcBalanceModuleDependencies } from '#src/modules/btc/balance/balance.types.ts';

/**
 * Builds the `btc balance` module: its command, bound to its dependencies.
 *
 * @param {BtcBalanceModuleDependencies} deps - Stdout, the configuration and the network.
 *
 * @returns {BtcBalanceModule} The command, ready for its guarded route.
 */
export function createBtcBalanceModule(deps: BtcBalanceModuleDependencies): BtcBalanceModule {
  return {
    run: (_args: readonly string[], access: BitcoinAccess): Promise<void> => runBtcBalanceCommand(access, deps),
    check: (args: readonly string[]): void => {
      parseBtcBalanceArguments(args);
    },
  };
}
