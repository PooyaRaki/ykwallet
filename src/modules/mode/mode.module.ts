import { MODE_MESSAGES } from '#src/modules/mode/mode.messages.ts';
import { runModeCommand } from '#src/modules/mode/mode.command.ts';
import type { CliCommand } from '#src/core/terminal/terminal.types.ts';
import type { ModeModuleDependencies } from '#src/modules/mode/mode.types.ts';

/**
 * Builds the mode module: the `ykwallet mode` command, bound to its dependencies.
 *
 * @param {ModeModuleDependencies} deps - The streams and the configuration.
 *
 * @returns {CliCommand} The command, as the router lists, explains and runs it.
 */
export function createModeModule(deps: ModeModuleDependencies): CliCommand {
  return {
    name: 'mode',
    summary: MODE_MESSAGES.summary,
    help: MODE_MESSAGES.help,
    run: (args: readonly string[]): Promise<number> => runModeCommand(args, deps),
  };
}
