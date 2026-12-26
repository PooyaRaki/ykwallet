import { readArguments } from '#src/core/router/read-arguments.ts';
import type { BitcoinAccess } from '#src/core/guard/guard.types.ts';
import { sendBitcoin } from '#src/modules/btc/send/send.service.ts';
import { parseArguments } from '#src/core/router/parse-arguments.ts';
import type { SendRequest } from '#src/modules/btc/send/send.types.ts';
import { btcSendArgumentsSchema } from '#src/modules/btc/send/send.schemas.ts';
import type { BtcSendModuleDependencies } from '#src/modules/btc/send/send.types.ts';
import { BTC_SEND_PATH, BTC_SEND_OPTIONS } from '#src/modules/btc/send/send.constants.ts';

/**
 * Validates the arguments of `ykwallet btc send`.
 *
 * @param {readonly string[]} args - The arguments after `btc send`.
 *
 * @returns {SendRequest} The payment as typed: its address (not yet checked against the network), amount and fee rate.
 * @throws {Error} If there are not exactly an address and an amount, the address or the amount is invalid, or `--fee-rate` is not a
 * number of at least 1.
 */
export function parseBtcSendArguments(args: readonly string[]): SendRequest {
  return parseArguments(btcSendArgumentsSchema, readArguments(args, BTC_SEND_OPTIONS, BTC_SEND_PATH));
}

/**
 * The `ykwallet btc send` command: runs {@link sendBitcoin} on the unlocked YubiKey and prints the transaction id to
 * stdout. The payment and the prompts go to stderr. Its guard has checked the arguments, and reports any error.
 *
 * @param {readonly string[]} args - The arguments after `btc send`.
 * @param {BitcoinAccess} access - The unlocked YubiKey and the terminal, from the PIN guard.
 * @param {BtcSendModuleDependencies} deps - Stdout, the configuration and the network.
 *
 * @throws {Error} If the payment is refused, not confirmed, not signed, or not broadcast.
 */
export async function runBtcSendCommand(
  args: readonly string[],
  access: BitcoinAccess,
  deps: BtcSendModuleDependencies,
): Promise<void> {
  const txid = await sendBitcoin(parseBtcSendArguments(args), access, deps);
  deps.stdout.write(`${txid}\n`);
}
