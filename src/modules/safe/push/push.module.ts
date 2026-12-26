import type { CardAccess } from '#src/core/guard/guard.types.ts';
import { runPushCommand, parsePushArguments } from '#src/modules/safe/push/push.command.ts';
import type { PushModule, PushModuleDependencies } from '#src/modules/safe/push/push.types.ts';

/**
 * Builds the push module: the `ykwallet safe push` command, bound to its dependencies.
 *
 * @param {PushModuleDependencies} deps - Stdout, the configuration and the network.
 *
 * @returns {PushModule} The command, ready for its guarded route.
 */
export function createPushModule(deps: PushModuleDependencies): PushModule {
  return {
    run: (args: readonly string[], access: CardAccess): Promise<void> => runPushCommand(args, access, deps),
    check: (args: readonly string[]): void => {
      parsePushArguments(args);
    },
  };
}
