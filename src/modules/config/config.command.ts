import { readArguments } from '#src/core/router/read-arguments.ts';
import { parseArguments } from '#src/core/router/parse-arguments.ts';
import { CONFIG_OPTIONS } from '#src/modules/config/config.constants.ts';
import { storeTypedApiKey } from '#src/modules/config/config.service.ts';
import { noArgumentsSchema } from '#src/modules/config/config.schemas.ts';
import type { Wallet, BlockedWallet } from '#src/core/wallet/wallet.types.ts';
import { CONFIG_COMMAND_MESSAGES } from '#src/modules/config/config.messages.ts';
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
 * The `ykwallet config api-key` command: stores the Safe API key, typed hidden, in the settings of the wallet.
 *
 * @param {Wallet} wallet - The wallet the command works with.
 * @param {ConfigCommandsDependencies} deps - Stdout.
 *
 * @throws {Error} If the key is malformed or cannot be stored.
 */
export async function runApiKeyCommand(wallet: Wallet, deps: ConfigCommandsDependencies): Promise<void> {
  await storeTypedApiKey(wallet);
  deps.stdout.write(`${CONFIG_COMMAND_MESSAGES.apiKeySaved}\n`);
}

/**
 * The `ykwallet config unblock-pin` command: has the user choose a new user PIN in place of the blocked one.
 *
 * @param {BlockedWallet} wallet - The wallet whose user PIN is blocked.
 * @param {ConfigCommandsDependencies} deps - Stdout.
 *
 * @throws {Error} If no new PIN is chosen, or it cannot be set.
 */
export async function runUnblockPinCommand(wallet: BlockedWallet, deps: ConfigCommandsDependencies): Promise<void> {
  await wallet.chooseNewPin();
  deps.stdout.write(`${CONFIG_COMMAND_MESSAGES.pinUnblocked}\n`);
}
