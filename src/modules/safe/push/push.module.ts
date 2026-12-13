import type { CliCommand } from '#src/core/terminal/terminal.types.ts';
import { PUSH_MESSAGES } from '#src/modules/safe/push/push.messages.ts';
import { runPushCommand } from '#src/modules/safe/push/push.command.ts';
import type { PushModuleDependencies } from '#src/modules/safe/push/push.types.ts';

/**
 * Builds the push module: the `ykwallet push` command, bound to its dependencies.
 *
 * @param {PushModuleDependencies} deps - The streams, the configuration and the network.
 *
 * @returns {CliCommand} The command, as the router lists, explains and runs it.
 */
export function createPushModule(deps: PushModuleDependencies): CliCommand {
  return {
    name: 'push',
    summary: PUSH_MESSAGES.summary,
    help: PUSH_MESSAGES.help,
    run: (args: readonly string[]): Promise<number> => runPushCommand(args, deps),
  };
}
