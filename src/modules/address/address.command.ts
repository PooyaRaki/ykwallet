import type { ProofAccess } from '#src/core/guard/guard.types.ts';
import { readArguments } from '#src/core/router/read-arguments.ts';
import { parseArguments } from '#src/core/router/parse-arguments.ts';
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
 * The `ykwallet address` command: runs {@link proveAddress} on the unlocked YubiKey and prints the proven address to
 * stdout. Its guard has checked the arguments, and reports any error.
 *
 * @param {ProofAccess} access - The unlocked YubiKey and the terminal, from the PIN guard.
 * @param {AddressModuleDependencies} deps - Stdout and the random source.
 *
 * @throws {Error} If the signature fails or does not recover to the address.
 */
export async function runAddressCommand(access: ProofAccess, deps: AddressModuleDependencies): Promise<void> {
  deps.stdout.write(`${await proveAddress(access, deps.random)}\n`);
}
