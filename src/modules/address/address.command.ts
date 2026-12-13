import { proveAddress } from '#src/modules/address/address.service.ts';
import { ADDRESS_MESSAGES } from '#src/modules/address/address.messages.ts';
import { runCommand, withRawTerminal } from '#src/core/terminal/command-runner.ts';
import type { AddressModuleDependencies } from '#src/modules/address/address.types.ts';

/**
 * Refuses any argument: the command takes none (the router answers `-h` and `--help` before it runs).
 *
 * @param {readonly string[]} args - Arguments after `address`.
 *
 * @throws {Error} If any argument was given (the message includes the usage line).
 */
function refuseArguments(args: readonly string[]): void {
  if (args.length > 0) {
    throw new Error(ADDRESS_MESSAGES.noArguments(ADDRESS_MESSAGES.usage));
  }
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
    refuseArguments(args);
    const address = await withRawTerminal(deps, (phase) => proveAddress(phase, deps));
    deps.stdout.write(`${address}\n`);
  });
}
