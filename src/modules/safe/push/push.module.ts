import type { Wallet } from '#src/core/wallet/wallet.types.ts';
import { runPushCommand, parsePushArguments } from '#src/modules/safe/push/push.command.ts';
import type { PushModule, PushModuleDependencies } from '#src/modules/safe/push/push.types.ts';

/**
 * Builds the push module: the `ykwallet safe push` command, bound to its dependencies.
 *
 * @param {PushModuleDependencies} deps - Stdout and the network.
 *
 * @returns {PushModule} The command, ready for its route.
 */
export function createPushModule(deps: PushModuleDependencies): PushModule {
  return {
    run: (args: readonly string[], wallet: Wallet): Promise<void> => runPushCommand(args, wallet, deps),
    check: (args: readonly string[]): void => {
      parsePushArguments(args);
    },
  };
}
