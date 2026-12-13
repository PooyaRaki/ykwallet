import { runPushCommand, parsePushArguments } from '#src/modules/safe/push/push.command.ts';
import type { PushModule, PushModuleDependencies } from '#src/modules/safe/push/push.types.ts';

/**
 * Builds the push module: the `ykwallet safe push` command, bound to its dependencies.
 *
 * @param {PushModuleDependencies} deps - The streams, the configuration and the network.
 *
 * @returns {PushModule} The command, ready to register as a route.
 */
export function createPushModule(deps: PushModuleDependencies): PushModule {
  return {
    run: (args: readonly string[]): Promise<number> => runPushCommand(args, deps),
    check: (args: readonly string[]): void => {
      parsePushArguments(args);
    },
  };
}
