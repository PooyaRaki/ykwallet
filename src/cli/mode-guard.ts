// The mode check every command goes through, written once: a route that runs in one mode only declares it, and the CLI
// refuses it in the other mode before it runs. Nest would call it a guard reading the route's metadata.
import { CLI_MESSAGES } from '#src/cli/cli.messages.ts';
import { MODE } from '#src/core/config/config.constants.ts';
import type { CliDependencies } from '#src/cli/cli.types.ts';
import type { CommandRoute } from '#src/core/router/router.types.ts';
import { reportFailure } from '#src/core/terminal/report-failure.ts';
import type { ConnectivityMode } from '#src/shared/connectivity/connectivity.types.ts';

/**
 * Whether a command of one mode may run. An offline-only command (setup) runs on an encrypted configuration without
 * unlocking it: it never uses the network, and it must still run when the card holding the configuration's key is lost
 * or blocked.
 *
 * @param {CliDependencies['config']} config - The configuration.
 * @param {ConnectivityMode} mode - The mode the command runs in.
 *
 * @returns {Promise<boolean>} `false` when the configuration is in the other mode.
 * @throws {Error} If the configuration cannot be read or unlocked.
 */
async function isModeAllowed(config: CliDependencies['config'], mode: ConnectivityMode): Promise<boolean> {
  if (mode === MODE.OFFLINE && (await config.state()).kind === 'encrypted') {
    return true;
  }
  return (await config.load()).mode === mode;
}

/**
 * Refuses a command run in the mode it does not run in, with one `Error:` line naming the command that switches. Its
 * arguments are checked first, so a wrong one is reported as itself; the configuration is read only for a command
 * that declares a mode.
 *
 * @param {CliDependencies} deps - Stderr and the configuration.
 * @param {CommandRoute} command - The command the words reach.
 * @param {readonly string[]} path - The words that reached it, named in the refusal.
 * @param {readonly string[]} rest - The command's arguments.
 *
 * @returns {Promise<number | undefined>} 1 when the arguments, the configuration or the mode refuse the command;
 * `undefined` when it may run.
 */
export async function refuseWrongMode(
  deps: CliDependencies,
  command: CommandRoute,
  path: readonly string[],
  rest: readonly string[],
): Promise<number | undefined> {
  if (command.mode === undefined) {
    return undefined;
  }
  try {
    command.check(rest);
    if (await isModeAllowed(deps.config, command.mode)) {
      return undefined;
    }
  } catch (error) {
    return reportFailure(error, deps.stderr);
  }
  const refusal = command.mode === MODE.ONLINE ? CLI_MESSAGES.onlineOnly(path) : CLI_MESSAGES.offlineOnly(path);
  return reportFailure(new Error(refusal), deps.stderr);
}
