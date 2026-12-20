import { runBtcSendCommand, parseBtcSendArguments } from '#src/modules/btc/send/send.command.ts';
import type { BtcSendModule, BtcSendModuleDependencies } from '#src/modules/btc/send/send.types.ts';

/**
 * Builds the `btc send` module: its command, bound to its dependencies.
 *
 * @param {BtcSendModuleDependencies} deps - The streams, signals, the YubiKey and config modules, and the network.
 *
 * @returns {BtcSendModule} The command, ready to register as a route.
 */
export function createBtcSendModule(deps: BtcSendModuleDependencies): BtcSendModule {
  return {
    run: (args: readonly string[]): Promise<number> => runBtcSendCommand(args, deps),
    check: (args: readonly string[]): void => {
      parseBtcSendArguments(args);
    },
  };
}
