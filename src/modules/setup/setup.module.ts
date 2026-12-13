import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { runSetupCommand } from '#src/modules/setup/setup.command.ts';
import type { CliCommand } from '#src/core/terminal/terminal.types.ts';
import type { SetupModuleDependencies } from '#src/modules/setup/setup.types.ts';

/**
 * Builds the setup module: the `ykwallet setup` command, bound to its dependencies.
 *
 * @param {SetupModuleDependencies} deps - The streams, signals, the YubiKey module, the random source and the clock.
 *
 * @returns {CliCommand} The command, as the router lists, explains and runs it.
 */
export function createSetupModule(deps: SetupModuleDependencies): CliCommand {
  return {
    name: 'setup',
    summary: SETUP_MESSAGES.summary,
    help: SETUP_MESSAGES.help,
    run: (args: readonly string[]): Promise<number> => runSetupCommand(args, deps),
  };
}
