import { readArguments } from '#src/core/router/read-arguments.ts';
import { sendBitcoin } from '#src/modules/btc/send/send.service.ts';
import { parseArguments } from '#src/core/router/parse-arguments.ts';
import type { SendRequest } from '#src/modules/btc/send/send.types.ts';
import { btcSendArgumentsSchema } from '#src/modules/btc/send/send.schemas.ts';
import { runCommand, withRawTerminal } from '#src/core/terminal/command-runner.ts';
import type { BtcSendModuleDependencies } from '#src/modules/btc/send/send.types.ts';
import { BTC_SEND_PATH, BTC_SEND_OPTIONS } from '#src/modules/btc/send/send.constants.ts';

/**
 * Validates the arguments of `ykwallet btc send`.
 *
 * @param {readonly string[]} args - The arguments after `btc send`.
 *
 * @returns {SendRequest} The payment as typed: its address (not yet checked against the network), amount and fee rate.
 * @throws {Error} If there are not exactly an address and an amount, the amount is invalid, or `--fee-rate` is not a
 * number of at least 1.
 */
export function parseBtcSendArguments(args: readonly string[]): SendRequest {
  return parseArguments(btcSendArgumentsSchema, readArguments(args, BTC_SEND_OPTIONS, BTC_SEND_PATH));
}

/**
 * The `ykwallet btc send` command: validates the arguments, runs {@link sendBitcoin} with the terminal in raw mode, and
 * prints the transaction id to stdout. The payment, prompts and errors go to stderr.
 *
 * @param {readonly string[]} args - The arguments after `btc send`.
 * @param {BtcSendModuleDependencies} deps - The streams, signals, the YubiKey and config modules, and the network.
 *
 * @returns {Promise<number>} The exit code: 0 once broadcast, 1 on any error or refusal, 130 if the user cancelled.
 */
export async function runBtcSendCommand(args: readonly string[], deps: BtcSendModuleDependencies): Promise<number> {
  return await runCommand(deps.stderr, async () => {
    const request = parseBtcSendArguments(args);
    const txid = await withRawTerminal(deps, (phase) => sendBitcoin(request, phase, deps));
    deps.stdout.write(`${txid}\n`);
  });
}
