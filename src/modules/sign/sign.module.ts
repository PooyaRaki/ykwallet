import { SIGN_MESSAGES } from '#src/modules/sign/sign.messages.ts';
import { runSignCommand } from '#src/modules/sign/sign.command.ts';
import type { CliCommand } from '#src/core/terminal/terminal.types.ts';
import type { SignModuleDependencies } from '#src/modules/sign/sign.types.ts';

/**
 * Builds the sign module: the `ykwallet sign` command, bound to its dependencies.
 *
 * @param {SignModuleDependencies} deps - The streams, signals and the YubiKey module.
 *
 * @returns {CliCommand} The command, as the router lists, explains and runs it.
 */
export function createSignModule(deps: SignModuleDependencies): CliCommand {
  return {
    name: 'sign',
    summary: SIGN_MESSAGES.summary,
    help: SIGN_MESSAGES.help,
    run: (args: readonly string[]): Promise<number> => runSignCommand(args, deps),
  };
}
