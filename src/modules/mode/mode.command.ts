import { writeLine } from '#src/core/terminal/painter.ts';
import { MODE } from '#src/core/config/config.constants.ts';
import { applyMode } from '#src/modules/mode/mode.service.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { runCommand } from '#src/core/terminal/command-runner.ts';
import { MODE_MESSAGES } from '#src/modules/mode/mode.messages.ts';
import { readArguments } from '#src/core/router/read-arguments.ts';
import { parseArguments } from '#src/core/router/parse-arguments.ts';
import { modeArgumentsSchema } from '#src/modules/mode/mode.schemas.ts';
import type { ModeModuleDependencies } from '#src/modules/mode/mode.types.ts';
import { MODE_PATH, MODE_OPTIONS } from '#src/modules/mode/mode.constants.ts';
import type { ConnectivityMode } from '#src/shared/connectivity/connectivity.types.ts';

/**
 * Parses the command-line arguments: nothing, or one mode.
 *
 * @param {readonly string[]} args - Arguments after `mode`.
 *
 * @returns {ConnectivityMode | undefined} The mode to switch to, or `undefined` to show the mode.
 * @throws {Error} If the arguments are malformed (the message includes the usage line).
 */
export function parseModeArguments(args: readonly string[]): ConnectivityMode | undefined {
  return parseArguments(modeArgumentsSchema, readArguments(args, MODE_OPTIONS, MODE_PATH));
}

/**
 * The `ykwallet mode` command: shows the mode, or switches it and says where it was saved. Reading an
 * encrypted configuration, and saving any, asks for the YubiKey and its PIN. An error is one `Error: …` line on stderr.
 *
 * @param {readonly string[]} args - The arguments after `mode`.
 * @param {ModeModuleDependencies} deps - The streams and the configuration.
 *
 * @returns {Promise<number>} The exit code: 0 on success, 1 on any error.
 */
export async function runModeCommand(args: readonly string[], deps: ModeModuleDependencies): Promise<number> {
  return await runCommand(deps.stderr, async () => {
    const mode = parseModeArguments(args);
    const config = await applyMode(mode, deps);
    if (mode !== undefined) {
      writeLine(deps.stderr, `${EMOJI.write} ${MODE_MESSAGES.saved(config.path)}`, 'success');
    }
    deps.stdout.write(`${config.mode === MODE.ONLINE ? MODE_MESSAGES.online : MODE_MESSAGES.offline}\n`);
  });
}
