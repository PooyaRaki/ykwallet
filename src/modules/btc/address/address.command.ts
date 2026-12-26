import { readArguments } from '#src/core/router/read-arguments.ts';
import { parseArguments } from '#src/core/router/parse-arguments.ts';
import type { BitcoinWallet } from '#src/core/wallet/wallet.types.ts';
import { proveBitcoinAddress } from '#src/modules/btc/address/address.service.ts';
import { btcAddressArgumentsSchema } from '#src/modules/btc/address/address.schemas.ts';
import type { BtcAddressModuleDependencies } from '#src/modules/btc/address/address.types.ts';
import { BTC_ADDRESS_PATH, BTC_ADDRESS_OPTIONS } from '#src/modules/btc/address/address.constants.ts';

/**
 * Validates the arguments of `ykwallet btc address`: there must be none.
 *
 * @param {readonly string[]} args - The arguments after `btc address`.
 *
 * @throws {Error} For any positional or option.
 */
export function parseBtcAddressArguments(args: readonly string[]): void {
  parseArguments(btcAddressArgumentsSchema, readArguments(args, BTC_ADDRESS_OPTIONS, BTC_ADDRESS_PATH));
}

/**
 * The `ykwallet btc address` command: runs {@link proveBitcoinAddress} and prints the proven
 * address to stdout.
 *
 * @param {BitcoinWallet} wallet - The wallet the command works with.
 * @param {BtcAddressModuleDependencies} deps - Stdout and randomness.
 *
 * @throws {Error} If the settings are invalid, or the signature fails or does not verify.
 */
export async function runBtcAddressCommand(wallet: BitcoinWallet, deps: BtcAddressModuleDependencies): Promise<void> {
  deps.stdout.write(`${await proveBitcoinAddress(wallet, deps)}\n`);
}
