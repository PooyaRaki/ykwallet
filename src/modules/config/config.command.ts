import { writeLine } from '#src/core/terminal/painter.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { readArguments } from '#src/core/router/read-arguments.ts';
import { parseArguments } from '#src/core/router/parse-arguments.ts';
import { CONFIG_OPTIONS } from '#src/modules/config/config.constants.ts';
import { storeTypedApiKey } from '#src/modules/config/config.service.ts';
import { noArgumentsSchema } from '#src/modules/config/config.schemas.ts';
import { CONFIG_COMMAND_MESSAGES } from '#src/modules/config/config.messages.ts';
import { runCommand, withPromptContext } from '#src/core/terminal/command-runner.ts';
import type { ConfigCommandsDependencies } from '#src/modules/config/config.types.ts';

/**
 * Parses the arguments of a `ykwallet config` command, which takes none.
 *
 * @param {readonly string[]} args - The arguments after the command's name.
 * @param {readonly string[]} path - The words that reach the command.
 *
 * @throws {Error} If there is any argument (the message includes the usage line).
 */
export function parseConfigArguments(args: readonly string[], path: readonly string[]): void {
  parseArguments(noArgumentsSchema(path), readArguments(args, CONFIG_OPTIONS, path));
}

/**
 * The `ykwallet config encrypt` command: encrypts the configuration with a new key on a YubiKey and names the card.
 *
 * @param {readonly string[]} args - The arguments after `encrypt`.
 * @param {readonly string[]} path - The words that reach the command.
 * @param {ConfigCommandsDependencies} deps - The terminal, the streams, the signals and the configuration.
 *
 * @returns {Promise<number>} The exit code: 0 on success, 1 on any error or refusal, 130 if the user cancelled.
 */
export async function runEncryptCommand(
  args: readonly string[],
  path: readonly string[],
  deps: ConfigCommandsDependencies,
): Promise<number> {
  return await runCommand(deps.stderr, async () => {
    parseConfigArguments(args, path);
    const serial = await withPromptContext(deps, (prompts) => deps.config.encrypt(prompts));
    deps.stdout.write(`${CONFIG_COMMAND_MESSAGES.encrypted(serial)}\n`);
  });
}

/**
 * The `ykwallet config decrypt` command: writes the configuration back as plain JSON, warning when a stored API key
 * was left out.
 *
 * @param {readonly string[]} args - The arguments after `decrypt`.
 * @param {readonly string[]} path - The words that reach the command.
 * @param {ConfigCommandsDependencies} deps - The terminal, the streams, the signals and the configuration.
 *
 * @returns {Promise<number>} The exit code: 0 on success, 1 on any error or refusal, 130 if the user cancelled.
 */
export async function runDecryptCommand(
  args: readonly string[],
  path: readonly string[],
  deps: ConfigCommandsDependencies,
): Promise<number> {
  return await runCommand(deps.stderr, async () => {
    parseConfigArguments(args, path);
    const { droppedApiKey } = await withPromptContext(deps, (prompts) => deps.config.decrypt(prompts));
    if (droppedApiKey) {
      writeLine(deps.stderr, `${EMOJI.alert} ${CONFIG_COMMAND_MESSAGES.droppedApiKey}`, 'warning');
    }
    deps.stdout.write(`${CONFIG_COMMAND_MESSAGES.decrypted}\n`);
  });
}

/**
 * The `ykwallet config api-key` command: stores the Safe API key, typed hidden, in the encrypted configuration.
 *
 * @param {readonly string[]} args - The arguments after `api-key`.
 * @param {readonly string[]} path - The words that reach the command.
 * @param {ConfigCommandsDependencies} deps - The terminal, the streams, the signals and the configuration.
 *
 * @returns {Promise<number>} The exit code: 0 on success, 1 on any error or refusal, 130 if the user cancelled.
 */
export async function runApiKeyCommand(
  args: readonly string[],
  path: readonly string[],
  deps: ConfigCommandsDependencies,
): Promise<number> {
  return await runCommand(deps.stderr, async () => {
    parseConfigArguments(args, path);
    await withPromptContext(deps, (prompts) => storeTypedApiKey(prompts, deps.config));
    deps.stdout.write(`${CONFIG_COMMAND_MESSAGES.apiKeySaved}\n`);
  });
}
