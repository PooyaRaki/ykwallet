import type { CardAccess } from '#src/core/guard/guard.types.ts';
import { CONFIG_GROUP, CONFIG_COMMAND_NAMES } from '#src/modules/config/config.constants.ts';
import { runApiKeyCommand, parseConfigArguments } from '#src/modules/config/config.command.ts';
import type { ConfigCommandsModule, ConfigCommandsDependencies } from '#src/modules/config/config.types.ts';

/**
 * Builds the `ykwallet config` module: its api-key command, bound to its dependencies.
 *
 * @param {ConfigCommandsDependencies} deps - Stdout and the configuration.
 *
 * @returns {ConfigCommandsModule} The command.
 */
export function createConfigCommandsModule(deps: ConfigCommandsDependencies): ConfigCommandsModule {
  const path = [CONFIG_GROUP, CONFIG_COMMAND_NAMES.apiKey];
  return {
    apiKey: {
      run: (_args: readonly string[], access: CardAccess): Promise<void> => runApiKeyCommand(access, deps),
      check: (args: readonly string[]): void => {
        parseConfigArguments(args, path);
      },
    },
  };
}
