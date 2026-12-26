import type { BitcoinAccess } from '#src/core/guard/guard.types.ts';
import { runBtcSendCommand, parseBtcSendArguments } from '#src/modules/btc/send/send.command.ts';
import type { BtcSendModule, BtcSendModuleDependencies } from '#src/modules/btc/send/send.types.ts';

/**
 * Builds the `btc send` module: its command, bound to its dependencies.
 *
 * @param {BtcSendModuleDependencies} deps - Stdout, the configuration and the network.
 *
 * @returns {BtcSendModule} The command, ready for its guarded route.
 */
export function createBtcSendModule(deps: BtcSendModuleDependencies): BtcSendModule {
  return {
    run: (args: readonly string[], access: BitcoinAccess): Promise<void> => runBtcSendCommand(args, access, deps),
    check: (args: readonly string[]): void => {
      parseBtcSendArguments(args);
    },
  };
}
