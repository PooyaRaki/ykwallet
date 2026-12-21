// The `ykwallet setup` command. Read `runSetupCommand` (at the bottom) first: it lists the whole flow, step by step.
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { drawBox, emojiTitle } from '#src/core/terminal/layout.ts';
import { readArguments } from '#src/core/router/read-arguments.ts';
import { setUpYubiKey } from '#src/modules/setup/setup.service.ts';
import { parseArguments } from '#src/core/router/parse-arguments.ts';
import type { CommandIo } from '#src/core/terminal/terminal.types.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { writeLine, painterFor } from '#src/core/terminal/painter.ts';
import { setupArgumentsSchema } from '#src/modules/setup/setup.schemas.ts';
import { SETUP_PATH, SETUP_OPTIONS } from '#src/modules/setup/setup.constants.ts';
import { runCommand, withRawTerminal } from '#src/core/terminal/command-runner.ts';
import type { SetupResult, SetupModuleDependencies } from '#src/modules/setup/setup.types.ts';

/**
 * Describes what went wrong after the key reached the card: a write that failed, or a chosen setting that reads back
 * off.
 *
 * @param {SetupResult} result - How the run ended.
 *
 * @returns {string | undefined} The message, with what to do about it, or `undefined` when nothing went wrong.
 */
function problemAfterKey(result: SetupResult): string | undefined {
  if (result.failedStep !== undefined) {
    return SETUP_MESSAGES.stoppedAfterKey(
      SETUP_MESSAGES.writeStep[result.failedStep].name,
      SETUP_MESSAGES.failedStepAdvice[result.failedStep],
    );
  }
  if (result.settingOff !== undefined) {
    return SETUP_MESSAGES.settingNotOn(result.settingOff);
  }
  return undefined;
}

/**
 * Prints one address in a box on stderr, and bare on stdout when stdout is redirected: in a terminal both would show,
 * the same address twice.
 *
 * @param {string} title - The title of the box.
 * @param {string} address - The address.
 * @param {CommandIo} deps - Provides stdout and stderr.
 */
function showAddress(title: string, address: string, deps: CommandIo): void {
  const paint = painterFor(deps.stderr);
  const lines = ['', `  ${paint(address, 'value')}  `, ''];
  deps.stderr.write(`\n${drawBox(lines, { title: emojiTitle(EMOJI.party, title), role: 'success' }, paint)}`);
  if (deps.stdout.isTTY !== true) {
    deps.stdout.write(`${address}\n`);
  }
}

/**
 * Prints the Ethereum address, then the Bitcoin address, as {@link showAddress} does, then on stderr the Safe owner
 * note (only when nothing went wrong) and the policy items the card still misses.
 *
 * @param {SetupResult} result - How the run ended.
 * @param {CommandIo} deps - Provides stdout and stderr.
 *
 * @throws {Error} Naming the failed step or the setting that reads back off, if there is one.
 */
function reportResult(result: SetupResult, deps: CommandIo): void {
  showAddress(SETUP_MESSAGES.addressTitle, result.address, deps);
  showAddress(SETUP_MESSAGES.bitcoinAddressTitle, result.bitcoinAddress, deps);
  const problem = problemAfterKey(result);
  if (problem === undefined) {
    writeLine(deps.stderr, `${EMOJI.safe} ${SETUP_MESSAGES.safeOwnerNote[result.origin]}`, 'success');
  }
  for (const gap of result.policyGaps) {
    writeLine(deps.stderr, `${EMOJI.alert} ${SETUP_MESSAGES.policyReminder(gap)}`, 'warning');
  }
  if (problem !== undefined) {
    throw new Error(problem);
  }
}

/**
 * Validates the arguments of `ykwallet setup`: there must be none.
 *
 * @param {readonly string[]} args - The arguments after `setup`.
 *
 * @throws {Error} For any positional or option.
 */
export function parseSetupArguments(args: readonly string[]): void {
  parseArguments(setupArgumentsSchema, readArguments(args, SETUP_OPTIONS, SETUP_PATH));
}

/**
 * The `ykwallet setup` command: refuses any argument and a redirected stderr, runs {@link setUpYubiKey} with the
 * terminal in raw mode, then prints the Ethereum and the Bitcoin address in boxes on stderr (and to stdout, one per
 * line, when it is redirected), the Safe owner note and any `ykwallet safe sign` policy item still off. If a write
 * after the key step failed, or a chosen setting reads back off, an `Error:` line names it instead of the note, and the
 * exit code is 1. Prompts, progress and errors go to stderr.
 *
 * @param {readonly string[]} args - The arguments after `setup`.
 * @param {SetupModuleDependencies} deps - The streams, signals, the YubiKey module, the random source and the clock.
 *
 * @returns {Promise<number>} The exit code: 0 on success, 1 on any error or refusal, 130 if the user cancelled.
 */
export async function runSetupCommand(args: readonly string[], deps: SetupModuleDependencies): Promise<number> {
  return await runCommand(deps.stderr, async () => {
    parseSetupArguments(args);
    if (deps.stderr.isTTY !== true) {
      throw new Error(SETUP_MESSAGES.stderrRedirected);
    }
    reportResult(await withRawTerminal(deps, (phase) => setUpYubiKey(phase, deps)), deps);
  });
}
