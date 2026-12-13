import { readArguments } from '#src/core/router/read-arguments.ts';
import { parseArguments } from '#src/core/router/parse-arguments.ts';
import { proveAddress } from '#src/modules/address/address.service.ts';
import { addressArgumentsSchema } from '#src/modules/address/address.schemas.ts';
import { runCommand, withRawTerminal } from '#src/core/terminal/command-runner.ts';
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
 * The `ykwallet address` command: refuses any argument, runs {@link proveAddress} with the terminal in raw mode, and
 * prints the proven address to stdout. Prompts, progress and errors go to stderr; an error is one `Error: …` line.
 *
 * @param {readonly string[]} args - The arguments after `address`.
 * @param {AddressModuleDependencies} deps - The streams, signals, the YubiKey module and the random source.
 *
 * @returns {Promise<number>} The exit code: 0 on success, 1 on any error or refusal, 130 if the user cancelled.
 */
export async function runAddressCommand(args: readonly string[], deps: AddressModuleDependencies): Promise<number> {
  return await runCommand(deps.stderr, async () => {
    parseAddressArguments(args);
    const address = await withRawTerminal(deps, (phase) => proveAddress(phase, deps));
    deps.stdout.write(`${address}\n`);
  });
}
