import { readArguments } from '#src/core/router/read-arguments.ts';
import { parseArguments } from '#src/core/router/parse-arguments.ts';
import type { AddressWallet } from '#src/core/wallet/wallet.types.ts';
import { proveAddress } from '#src/modules/address/address.service.ts';
import { addressArgumentsSchema } from '#src/modules/address/address.schemas.ts';
import type { AddressModuleDependencies } from '#src/modules/address/address.types.ts';
import { ADDRESS_PATH, ADDRESS_OPTIONS } from '#src/modules/address/address.constants.ts';

/**
 * Validates the arguments of `ykwallet address`: there must be none.
 *
 * @param {readonly string[]} args - The arguments after `address`.
 *
 * @throws {Error} For any positional or option.
 */
export function parseAddressArguments(args: readonly string[]): void {
  parseArguments(addressArgumentsSchema, readArguments(args, ADDRESS_OPTIONS, ADDRESS_PATH));
}

/**
 * The `ykwallet address` command: runs {@link proveAddress} and prints the proven address to
 * stdout.
 *
 * @param {AddressWallet} wallet - The wallet the command works with.
 * @param {AddressModuleDependencies} deps - Stdout and the random source.
 *
 * @throws {Error} If the signature fails or does not recover to the address.
 */
export async function runAddressCommand(wallet: AddressWallet, deps: AddressModuleDependencies): Promise<void> {
  deps.stdout.write(`${await proveAddress(wallet, deps.random)}\n`);
}
