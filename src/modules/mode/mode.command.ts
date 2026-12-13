import { parseArgs } from 'node:util';
import { writeLine } from '#src/core/terminal/painter.ts';
import { MODE } from '#src/core/config/config.constants.ts';
import { applyMode } from '#src/modules/mode/mode.service.ts';
import { modeSchema } from '#src/core/config/config.schemas.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { errorMessage } from '#src/shared/text/error-message.ts';
import { parseWith } from '#src/shared/validation/validation.ts';
import { runCommand } from '#src/core/terminal/command-runner.ts';
import { MODE_MESSAGES } from '#src/modules/mode/mode.messages.ts';
import type { ConnectivityMode } from '#src/core/config/config.types.ts';
import type { ModeModuleDependencies } from '#src/modules/mode/mode.types.ts';

/**
 * Parses the command-line arguments: nothing, or one mode.
 *
 * @param {readonly string[]} args - Arguments after `mode`.
 *
 * @returns {ConnectivityMode | undefined} The mode to switch to, or `undefined` to show the mode.
 * @throws {Error} If the arguments are malformed (the message includes the usage line).
 */
export function parseModeArguments(args: readonly string[]): ConnectivityMode | undefined {
  let positionals: string[];
  try {
    ({ positionals } = parseArgs({ args: [...args], strict: true, allowPositionals: true, options: {} }));
  } catch (error) {
    throw new Error(MODE_MESSAGES.badOption(errorMessage(error), MODE_MESSAGES.usage), { cause: error });
  }
  const [mode, ...extra] = positionals;
  if (extra.length > 0) {
    throw new Error(MODE_MESSAGES.oneMode(MODE_MESSAGES.usage));
  }
  return mode === undefined ? undefined : parseWith(modeSchema, mode, 'mode');
}

/**
 * The `ykwallet mode` command: shows the mode, or switches it and says where it was saved. It needs no terminal and no
 * card. An error is one `Error: …` line on stderr.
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
