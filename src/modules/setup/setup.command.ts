// The `ykwallet setup` command. Read `runSetupCommand` (at the bottom) first: it lists the whole flow, step by step.
import { drawBox, emojiTitle } from '#src/core/terminal/layout.ts';
import { readArguments } from '#src/core/router/read-arguments.ts';
import { setUpYubiKey } from '#src/modules/setup/setup.service.ts';
import { parseArguments } from '#src/core/router/parse-arguments.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { writeLine, painterFor } from '#src/core/terminal/painter.ts';
import { setupArgumentsSchema } from '#src/modules/setup/setup.schemas.ts';
import { EMOJI, COIN_SYMBOL } from '#src/core/terminal/terminal.constants.ts';
import type { CoinRole, CommandIo } from '#src/core/terminal/terminal.types.ts';
import { SETUP_PATH, SETUP_OPTIONS } from '#src/modules/setup/setup.constants.ts';
import { runCommand, withRawTerminal } from '#src/core/terminal/command-runner.ts';
import type { SetupResult, SetupModuleDependencies } from '#src/modules/setup/setup.types.ts';

/**
 * Prints one address in a box on stderr, and bare on stdout when stdout is redirected: in a terminal both would show,
 * the same address twice.
 *
 * @param {CoinRole} coin - Whose symbol starts the title, in its colour.
 * @param {string} title - The title of the box.
 * @param {string} address - The address.
 * @param {CommandIo} deps - Provides stdout and stderr.
 */
function showAddress(coin: CoinRole, title: string, address: string, deps: CommandIo): void {
  const paint = painterFor(deps.stderr);
  const lines = ['', `  ${paint(address, 'value')}  `, ''];
  const boxTitle = emojiTitle(paint(COIN_SYMBOL[coin], coin), title);
  deps.stderr.write(`\n${drawBox(lines, { title: boxTitle, role: 'success' }, paint)}`);
  if (deps.stdout.isTTY !== true) {
    deps.stdout.write(`${address}\n`);
  }
}

/**
 * Prints the Ethereum address, then the Bitcoin address, as {@link showAddress} does, then on stderr the mainnet
 * notice (only with a configuration) and the address note (only when every write succeeded).
 *
 * @param {SetupResult} result - How the run ended.
 * @param {CommandIo} deps - Provides stdout and stderr.
 *
 * @throws {Error} Naming the failed step and what to do about it, if a write after the key step failed.
 */
function reportResult(result: SetupResult, deps: CommandIo): void {
  showAddress('ethereum', SETUP_MESSAGES.addressTitle, result.address, deps);
  showAddress('bitcoin', SETUP_MESSAGES.bitcoinAddressTitle, result.bitcoinAddress, deps);
  if (result.hasConfig) {
    writeLine(deps.stderr, `${EMOJI.settings} ${SETUP_MESSAGES.mainnetAddress}`, 'muted');
  }
  const { failedStep } = result;
  if (failedStep !== undefined) {
    const { name } = SETUP_MESSAGES.writeStep[failedStep];
    throw new Error(SETUP_MESSAGES.stoppedAfterKey(name, SETUP_MESSAGES.failedStepAdvice[failedStep]));
  }
  writeLine(deps.stderr, `${EMOJI.safe} ${SETUP_MESSAGES.addressNote[result.origin]}`, 'success');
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
 * line, when it is redirected) and the address note. If a fingerprint or generation time write failed, an `Error:` line
 * names it instead of the note, and the exit code is 1. If a security setting is off, no address is printed at all.
 * Prompts, progress and errors go to stderr.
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
