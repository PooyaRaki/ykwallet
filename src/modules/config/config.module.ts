import { CONFIG_GROUP, CONFIG_COMMAND_NAMES } from '#src/modules/config/config.constants.ts';
import type {
  ConfigCommand,
  ConfigCommandsModule,
  ConfigCommandsDependencies,
} from '#src/modules/config/config.types.ts';
import {
  runApiKeyCommand,
  runDecryptCommand,
  runEncryptCommand,
  parseConfigArguments,
} from '#src/modules/config/config.command.ts';

/**
 * Binds one `ykwallet config` command to its path and dependencies.
 *
 * @param {string} name - The command's word after `config`.
 * @param {(args: readonly string[], path: readonly string[], deps: ConfigCommandsDependencies) => Promise<number>} run -
 * The command.
 * @param {ConfigCommandsDependencies} deps - What it runs with.
 *
 * @returns {ConfigCommand} The command, ready to register as a route.
 */
function bindCommand(
  name: string,
  run: (args: readonly string[], path: readonly string[], deps: ConfigCommandsDependencies) => Promise<number>,
  deps: ConfigCommandsDependencies,
): ConfigCommand {
  const path = [CONFIG_GROUP, name];
  return {
    run: (args: readonly string[]): Promise<number> => run(args, path, deps),
    check: (args: readonly string[]): void => {
      parseConfigArguments(args, path);
    },
  };
}

/**
 * Builds the `ykwallet config` module: its encrypt, decrypt and api-key commands, bound to their dependencies.
 *
 * @param {ConfigCommandsDependencies} deps - The terminal, the streams, the signals and the configuration.
 *
 * @returns {ConfigCommandsModule} The three commands.
 */
export function createConfigCommandsModule(deps: ConfigCommandsDependencies): ConfigCommandsModule {
  return {
    encrypt: bindCommand(CONFIG_COMMAND_NAMES.encrypt, runEncryptCommand, deps),
    decrypt: bindCommand(CONFIG_COMMAND_NAMES.decrypt, runDecryptCommand, deps),
    apiKey: bindCommand(CONFIG_COMMAND_NAMES.apiKey, runApiKeyCommand, deps),
  };
}
