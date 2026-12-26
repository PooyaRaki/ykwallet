import { formatBtc } from '#src/modules/btc/tx/amount.ts';
import { readArguments } from '#src/core/router/read-arguments.ts';
import { parseArguments } from '#src/core/router/parse-arguments.ts';
import type { BitcoinWallet } from '#src/core/wallet/wallet.types.ts';
import { reportBalance } from '#src/modules/btc/balance/balance.service.ts';
import { BTC_BALANCE_MESSAGES } from '#src/modules/btc/balance/balance.messages.ts';
import { btcBalanceArgumentsSchema } from '#src/modules/btc/balance/balance.schemas.ts';
import { BTC_BALANCE_PATH, BTC_BALANCE_OPTIONS } from '#src/modules/btc/balance/balance.constants.ts';
import type { BalanceReport, BtcBalanceModuleDependencies } from '#src/modules/btc/balance/balance.types.ts';

/**
 * Writes a balance report as lines: the address, the balance, then one line per output (or a line saying there is
 * none).
 *
 * @param {BalanceReport} report - What the address holds.
 *
 * @returns {string[]} The lines, without newlines.
 */
function reportLines(report: BalanceReport): string[] {
  const outputs = report.outputs.map((output) =>
    BTC_BALANCE_MESSAGES.output(formatBtc(output.value), `${output.txid}:${output.vout}`, !output.confirmed),
  );
  return [
    report.address,
    BTC_BALANCE_MESSAGES.balance(formatBtc(report.confirmed), formatBtc(report.unconfirmed)),
    ...(outputs.length === 0 ? [BTC_BALANCE_MESSAGES.noOutputs] : outputs),
  ];
}

/**
 * Validates the arguments of `ykwallet btc balance`: there must be none.
 *
 * @param {readonly string[]} args - The arguments after `btc balance`.
 *
 * @throws {Error} For any positional or option.
 */
export function parseBtcBalanceArguments(args: readonly string[]): void {
  parseArguments(btcBalanceArgumentsSchema, readArguments(args, BTC_BALANCE_OPTIONS, BTC_BALANCE_PATH));
}

/**
 * The `ykwallet btc balance` command: runs {@link reportBalance} and prints the report to
 * stdout.
 *
 * @param {BitcoinWallet} wallet - The wallet the command works with.
 * @param {BtcBalanceModuleDependencies} deps - Stdout and the network.
 *
 * @throws {Error} If the settings are invalid, or the server cannot be reached or answers wrong.
 */
export async function runBtcBalanceCommand(wallet: BitcoinWallet, deps: BtcBalanceModuleDependencies): Promise<void> {
  const report = await reportBalance(wallet, deps);
  deps.stdout.write(`${reportLines(report).join('\n')}\n`);
}
