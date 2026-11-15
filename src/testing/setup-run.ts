import { faker } from '@faker-js/faker';
import { runSetupCommand } from '#src/cli/setup-command.ts';
import { CLEAR_SCREEN } from '#src/cli/setup.constants.ts';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { fakeBytes } from '#src/testing/faker.ts';
import { fakePcsc } from '#src/testing/sign-run.ts';
import { SETUP_READ_HEADERS, timing } from '#src/testing/testing.constants.ts';
import type { FakeReader } from '#src/testing/fake-reader.ts';
import type { RandomBytes } from '#src/types/random.types.ts';
import type { Run, SetupRunFakes } from '#src/types/testing.types.ts';

/**
 * Runs the setup command with fakes; the terminal's screen is stderr, and the clock is a random moment.
 *
 * @param {readonly string[]} args - The command-line arguments.
 * @param {FakeReader[][]} readerSets - Readers per PC/SC context, as for {@link fakePcsc}.
 * @param {readonly string[]} [typed] - Keystrokes for each prompt, in order.
 * @param {SetupRunFakes} [fakes] - Signals, terminal and random source to use instead of fresh ones.
 *
 * @returns {Promise<Run>} The exit code, both outputs, and the fakes for further checks.
 */
export async function runSetup(
  args: readonly string[],
  readerSets: FakeReader[][],
  typed: readonly string[] = [],
  fakes: SetupRunFakes = {},
): Promise<Run> {
  const { signals = new FakeSignals(), terminal = new FakeTerminal(), random = fakeBytes } = fakes;
  for (const keys of typed) {
    terminal.willType(keys);
  }
  const stdout = new FakeOutput();
  const { factory, contexts } = fakePcsc(...readerSets);
  const now = faker.date.past().getTime();
  const exitCode = await runSetupCommand({
    args,
    terminal,
    stdout,
    stderr: terminal.screen,
    signals,
    createPcscContext: factory,
    timing,
    random,
    now: () => now,
  });
  return { exitCode, stdout: stdout.text, stderr: terminal.screen.text, terminal, contexts, signals };
}

/**
 * The answers of a run that switches no setting on, keeps both PINs, adds no passphrase and confirms the seed.
 *
 * @param {Buffer} adminPin - The admin PIN to type.
 *
 * @returns {string[]} One entry per prompt.
 */
export function plainSetupAnswers(adminPin: Buffer): string[] {
  return ['y\r', 'n\r', 'n\r', 'n\r', `${adminPin}\r`, 'n\r', 'n\r', 'done\r'];
}

/**
 * A random source whose first call returns the given entropy (the mnemonic's), and faker bytes afterwards.
 *
 * @param {Readonly<Buffer>} entropy - What the first call returns, copied (the caller zeroes what it gets).
 *
 * @returns {RandomBytes} The random source.
 */
export function randomWithEntropy(entropy: Readonly<Buffer>): RandomBytes {
  let first = true;
  return (length) => {
    if (!first) {
      return fakeBytes(length);
    }
    first = false;
    return Buffer.from(entropy);
  };
}

/**
 * Reads the seed words off the screen, from the numbered grid shown before the screen is cleared.
 *
 * @param {string} stderr - Everything written to the screen.
 *
 * @returns {string} The words in order, separated by single spaces; empty when no grid was shown.
 */
export function seedOnScreen(stderr: string): string {
  const beforeClear = stderr.split(CLEAR_SCREEN)[0] ?? '';
  return Array.from(beforeClear.matchAll(/\d+\. +([a-z]+)/gu), ([, word]) => word ?? '').join(' ');
}

/**
 * Gives what was written to the screen after it was cleared.
 *
 * @param {string} stderr - Everything written to the screen.
 *
 * @returns {string} The text after the last clear, or an empty string if the screen was never cleared.
 */
export function afterClear(stderr: string): string {
  const parts = stderr.split(CLEAR_SCREEN);
  return parts.length > 1 ? (parts.at(-1) ?? '') : '';
}

/**
 * Picks the headers of the commands that write to the card (or check a PIN).
 *
 * @param {readonly string[]} headers - Headers (CLA INS P1 P2, upper-case hex) a fake card received.
 *
 * @returns {string[]} Those that are not read-only, in order.
 */
export function writeHeaders(headers: readonly string[]): string[] {
  return headers.filter((header) => !SETUP_READ_HEADERS.includes(header));
}
