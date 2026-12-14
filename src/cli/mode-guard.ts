// The mode check every command goes through, written once: a route that runs in one mode only declares it, and the CLI
// refuses it in the other mode before it runs. Nest would call it a guard reading the route's metadata.
import { CLI_MESSAGES } from '#src/cli/cli.messages.ts';
import { MODE } from '#src/core/config/config.constants.ts';
import type { CliDependencies } from '#src/cli/cli.types.ts';
import type { CommandRoute } from '#src/core/router/router.types.ts';
import { reportFailure } from '#src/core/terminal/report-failure.ts';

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
    const { mode } = await deps.config.load();
    if (mode === command.mode) {
      return undefined;
    }
  } catch (error) {
    return reportFailure(error, deps.stderr);
  }
  const refusal = command.mode === MODE.ONLINE ? CLI_MESSAGES.onlineOnly(path) : CLI_MESSAGES.offlineOnly(path);
  return reportFailure(new Error(refusal), deps.stderr);
}
