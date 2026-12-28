import type { Wallet, BlockedWallet } from '#src/core/wallet/wallet.types.ts';
import { CONFIG_GROUP, CONFIG_COMMAND_NAMES } from '#src/modules/config/config.constants.ts';
import type { ConfigCommandsModule, ConfigCommandsDependencies } from '#src/modules/config/config.types.ts';
import { runApiKeyCommand, parseConfigArguments, runUnblockPinCommand } from '#src/modules/config/config.command.ts';

/**
 * Builds the check of one command's arguments.
 *
 * @param {keyof ConfigCommandsModule} command - The command.
 *
 * @returns {(args: readonly string[]) => void} The check, which throws for any argument.
 */
function argumentCheck(command: keyof ConfigCommandsModule): (args: readonly string[]) => void {
  return (args: readonly string[]): void => {
    parseConfigArguments(args, [CONFIG_GROUP, CONFIG_COMMAND_NAMES[command]]);
  };
}

/**
 * Builds the `ykwallet config` module: its commands, bound to their dependencies.
 *
 * @param {ConfigCommandsDependencies} deps - Stdout.
 *
 * @returns {ConfigCommandsModule} The commands.
 */
export function createConfigCommandsModule(deps: ConfigCommandsDependencies): ConfigCommandsModule {
  return {
    apiKey: {
      run: (_args: readonly string[], wallet: Wallet): Promise<void> => runApiKeyCommand(wallet, deps),
      check: argumentCheck('apiKey'),
    },
    unblockPin: {
      run: (_args: readonly string[], wallet: BlockedWallet): Promise<void> => runUnblockPinCommand(wallet, deps),
      check: argumentCheck('unblockPin'),
    },
  };
}
