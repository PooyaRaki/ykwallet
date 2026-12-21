import { readArguments } from '#src/core/router/read-arguments.ts';
import { parseArguments } from '#src/core/router/parse-arguments.ts';
import { proveBitcoinAddress } from '#src/modules/btc/address/address.service.ts';
import { runCommand, withRawTerminal } from '#src/core/terminal/command-runner.ts';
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
 * The `ykwallet btc address` command: refuses any argument, runs {@link proveBitcoinAddress} with the terminal in raw
 * mode, and prints the proven address to stdout. Prompts, progress and errors go to stderr.
 *
 * @param {readonly string[]} args - The arguments after `btc address`.
 * @param {BtcAddressModuleDependencies} deps - The streams, signals, the YubiKey and config modules, and randomness.
 *
 * @returns {Promise<number>} The exit code: 0 on success, 1 on any error or refusal, 130 if the user cancelled.
 */
export async function runBtcAddressCommand(
  args: readonly string[],
  deps: BtcAddressModuleDependencies,
): Promise<number> {
  return await runCommand(deps.stderr, async () => {
    parseBtcAddressArguments(args);
    const address = await withRawTerminal(deps, (phase) => proveBitcoinAddress(phase, deps));
    deps.stdout.write(`${address}\n`);
  });
}
