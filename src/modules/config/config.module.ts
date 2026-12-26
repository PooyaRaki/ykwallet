import type { Wallet } from '#src/core/wallet/wallet.types.ts';
import { CONFIG_GROUP, CONFIG_COMMAND_NAMES } from '#src/modules/config/config.constants.ts';
import { runApiKeyCommand, parseConfigArguments } from '#src/modules/config/config.command.ts';
import type { ConfigCommandsModule, ConfigCommandsDependencies } from '#src/modules/config/config.types.ts';

/**
 * Builds the `ykwallet config` module: its api-key command, bound to its dependencies.
 *
 * @param {ConfigCommandsDependencies} deps - Stdout.
 *
 * @returns {ConfigCommandsModule} The command.
 */
export function createConfigCommandsModule(deps: ConfigCommandsDependencies): ConfigCommandsModule {
  const path = [CONFIG_GROUP, CONFIG_COMMAND_NAMES.apiKey];
  return {
    apiKey: {
      run: (_args: readonly string[], wallet: Wallet): Promise<void> => runApiKeyCommand(wallet, deps),
      check: (args: readonly string[]): void => {
        parseConfigArguments(args, path);
      },
    },
  };
}
