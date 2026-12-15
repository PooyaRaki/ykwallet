import { formatBtc } from '#src/modules/btc/tx/amount.ts';
import { readArguments } from '#src/core/router/read-arguments.ts';
import { parseArguments } from '#src/core/router/parse-arguments.ts';
import { reportBalance } from '#src/modules/btc/balance/balance.service.ts';
import { runCommand, withRawTerminal } from '#src/core/terminal/command-runner.ts';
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
 * The `ykwallet btc balance` command: refuses any argument, runs {@link reportBalance} with the terminal in raw mode,
 * and prints the report to stdout. Prompts and errors go to stderr.
 *
 * @param {readonly string[]} args - The arguments after `btc balance`.
 * @param {BtcBalanceModuleDependencies} deps - The streams, signals, the YubiKey and config modules, and the network.
 *
 * @returns {Promise<number>} The exit code: 0 on success, 1 on any error or refusal, 130 if the user cancelled.
 */
export async function runBtcBalanceCommand(
  args: readonly string[],
  deps: BtcBalanceModuleDependencies,
): Promise<number> {
  return await runCommand(deps.stderr, async () => {
    parseBtcBalanceArguments(args);
    const report = await withRawTerminal(deps, (phase) => reportBalance(phase, deps));
    deps.stdout.write(`${reportLines(report).join('\n')}\n`);
  });
}
