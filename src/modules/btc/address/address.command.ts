import { readArguments } from '#src/core/router/read-arguments.ts';
import type { BitcoinAccess } from '#src/core/guard/guard.types.ts';
import { parseArguments } from '#src/core/router/parse-arguments.ts';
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
 * The `ykwallet btc address` command: runs {@link proveBitcoinAddress} on the unlocked YubiKey and prints the proven
 * address to stdout. Its guard has checked the arguments, and reports any error.
 *
 * @param {BitcoinAccess} access - The unlocked YubiKey and the terminal, from the PIN guard.
 * @param {BtcAddressModuleDependencies} deps - Stdout, the configuration and randomness.
 *
 * @throws {Error} If the configuration is invalid, or the signature fails or does not verify.
 */
export async function runBtcAddressCommand(access: BitcoinAccess, deps: BtcAddressModuleDependencies): Promise<void> {
  deps.stdout.write(`${await proveBitcoinAddress(access, deps)}\n`);
}
