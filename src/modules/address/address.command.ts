import { readArguments } from '#src/core/router/read-arguments.ts';
import { parseArguments } from '#src/core/router/parse-arguments.ts';
import type { AddressWallet } from '#src/core/wallet/wallet.types.ts';
import { proveAddresses } from '#src/modules/address/address.service.ts';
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
 * The `ykwallet address` command: runs {@link proveAddresses} and prints each address to stdout, one per line, as soon
 * as its key is proven. A Bitcoin proof that fails does not take back the Ethereum address.
 *
 * @param {AddressWallet} wallet - The wallet the command works with.
 * @param {AddressModuleDependencies} deps - Stdout and the random source.
 *
 * @throws {Error} If a signature fails or does not match its key.
 */
export async function runAddressCommand(wallet: AddressWallet, deps: AddressModuleDependencies): Promise<void> {
  for await (const address of proveAddresses(wallet, deps.random)) {
    deps.stdout.write(`${address}\n`);
  }
}
