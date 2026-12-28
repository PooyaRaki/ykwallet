import { faker } from '@faker-js/faker';
import { fakePcsc } from '#src/testing/fake-pcsc.ts';
import { addressOf } from '#src/testing/address-of.ts';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { runConfigModule } from '#src/testing/fake-config.ts';
import { fakeSetupCard } from '#src/testing/fake-setup-card.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { p2wpkhAddress } from '#src/core/crypto/bitcoin-address.ts';
import type { SetupRunFakes } from '#src/testing/run-fakes.types.ts';
import { CLEAR_SCREEN } from '#src/modules/setup/setup.constants.ts';
import { createSetupModule } from '#src/modules/setup/setup.module.ts';
import { recordingSessions } from '#src/testing/recording-sessions.ts';
import { createYubiKeyModule } from '#src/core/yubikey/yubikey.module.ts';
import type { BitcoinNetwork } from '#src/shared/bitcoin/bitcoin.types.ts';
import { BITCOIN_NETWORK } from '#src/shared/bitcoin/bitcoin.constants.ts';
import { timing, SETUP_READ_HEADERS } from '#src/testing/testing.constants.ts';
import { fakeBytes, fakeNewPin, fakePassphrase, fakeReaderName } from '#src/testing/faker.ts';
import type { Run, FakeSetupCard, SetupCardInReader, FakeSetupCardOptions } from '#src/testing/testing.types.ts';

/**
 * The answers to the PIN prompts on a card without the KDF: the admin PIN, then a random new admin PIN and a random new
 * user PIN, each typed twice (setup turns the KDF on, so both new PINs are required without asking).
 *
 * @param {Buffer} adminPin - The admin PIN to type.
 *
 * @returns {string[]} One entry per prompt.
 */
function requiredPinAnswers(adminPin: Buffer): string[] {
  const newAdminPin = fakeNewPin('admin');
  const newUserPin = fakeNewPin('user');
  return [`${adminPin}\r`, `${newAdminPin}\r`, `${newAdminPin}\r`, `${newUserPin}\r`, `${newUserPin}\r`];
}

/**
 * Runs the setup command with fakes; the terminal's screen is stderr, stdout is redirected unless the fakes say
 * otherwise, and the clock is a random moment.
 *
 * @param {readonly string[]} args - The command-line arguments.
 * @param {FakeReader[][]} readerSets - Readers per PC/SC context, as for {@link fakePcsc}.
 * @param {readonly string[]} [typed] - Keystrokes for each prompt, in order.
 * @param {SetupRunFakes} [fakes] - Signals, terminal and random source to use instead of fresh ones, and
 * whether stdout is a terminal.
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
  stdout.isTTY = fakes.isStdoutTty ?? false;
  const { factory, contexts } = fakePcsc(...readerSets);
  const now = faker.date.past().getTime();
  const { yubiKey, allowlists } = recordingSessions(createYubiKeyModule({ createPcscContext: factory, timing }));
  const exitCode = await createSetupModule({
    terminal,
    stdout,
    stderr: terminal.screen,
    signals,
    random,
    now: () => now,
    yubiKey,
    config: runConfigModule(fakes),
  }).run(args);
  return { exitCode, stdout: stdout.text, stderr: terminal.screen.text, terminal, contexts, signals, allowlists };
}

/**
 * The answers of a run on a card without the KDF that makes the key from a seed, sets random new PINs, types a random
 * passphrase twice and confirms the seed.
 *
 * @param {Buffer} adminPin - The admin PIN to type.
 *
 * @returns {string[]} One entry per prompt.
 */
export function plainSetupAnswers(adminPin: Buffer): string[] {
  const passphrase = fakePassphrase();
  return ['y\r', '1\r', ...requiredPinAnswers(adminPin), `${passphrase}\r`, `${passphrase}\r`, 'done\r'];
}

/**
 * The answers of a run on a card without the KDF that generates the key on the card, sets random new PINs and accepts
 * that the key has no backup.
 *
 * @param {Buffer} adminPin - The admin PIN to type.
 *
 * @returns {string[]} One entry per prompt.
 */
export function cardSetupAnswers(adminPin: Buffer): string[] {
  return ['y\r', '2\r', ...requiredPinAnswers(adminPin), 'y\r'];
}

/**
 * The answers of a run on a card without the KDF that restores the key from a seed phrase, sets random new PINs, types
 * the 24 words and then the passphrase twice.
 *
 * @param {Buffer} adminPin - The admin PIN to type.
 * @param {string} phrase - The words, separated by single spaces.
 * @param {string} passphrase - The passphrase to type.
 *
 * @returns {string[]} One entry per prompt.
 */
export function restoreSetupAnswers(adminPin: Buffer, phrase: string, passphrase: string): string[] {
  const words = phrase.split(' ').map((word) => `${word}\r`);
  return ['y\r', '3\r', ...requiredPinAnswers(adminPin), ...words, `${passphrase}\r`, `${passphrase}\r`];
}

/**
 * Finds every run of consecutive mnemonic words that shows up in a text, ignoring case and anything between words.
 *
 * @param {string} text - What was written, e.g. stdout.
 * @param {string} mnemonic - The words, separated by single spaces.
 * @param {number} runLength - How many consecutive words make a run (at least 1).
 *
 * @returns {string[]} The runs found, each as words separated by single spaces; empty when none shows up.
 */
export function mnemonicRuns(text: string, mnemonic: string, runLength: number): string[] {
  const textWords = ` ${Array.from(text.toLowerCase().matchAll(/[a-z]+/gu), ([word]) => word).join(' ')} `;
  const words = mnemonic.split(' ');
  const runs = words
    .slice(0, words.length - runLength + 1)
    .map((_, start) => words.slice(start, start + runLength).join(' '));
  return runs.filter((run) => textWords.includes(` ${run} `));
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
  return Array.from(beforeClear.matchAll(/(?<=\d+\. +)[a-z]+/gu), ([word]) => word).join(' ');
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

/**
 * Puts a fake setup card behind one reader, used for both discovery and the session.
 *
 * @param {FakeSetupCardOptions} [options] - The card settings.
 * @param {string} [readerName] - The reader's name (default: a random one). Two cards present at once need two names,
 * from `fakeReaderNames`: a name that repeats is the same reader.
 *
 * @returns {SetupCardInReader} The card and its reader.
 */
export function cardInReader(options: FakeSetupCardOptions = {}, readerName?: string): SetupCardInReader {
  const card = fakeSetupCard(options);
  return { card, reader: new FakeReader(readerName ?? fakeReaderName(), { card }) };
}

/**
 * Gives the address setup prints for the key now in the card's signature slot.
 *
 * @param {FakeSetupCard} card - The fake card after the run.
 *
 * @returns {string} The checksummed address, or an empty string when the slot is empty.
 */
export function slotAddress(card: FakeSetupCard): string {
  return card.state.publicKey === undefined ? '' : addressOf(card.state.publicKey);
}

/**
 * Gives what setup prints on stdout for the keys now on the card: the Ethereum address, then the Bitcoin address.
 *
 * @param {FakeSetupCard} card - The fake card after the run, both slots filled.
 * @param {BitcoinNetwork} [network] - The network of the Bitcoin address; mainnet by default.
 *
 * @returns {string} Two lines, each ending with a newline.
 */
export function setupOutput(card: FakeSetupCard, network?: BitcoinNetwork): string {
  const bitcoin = card.state.authPublicKey ?? Buffer.alloc(0);
  return `${slotAddress(card)}\n${p2wpkhAddress(bitcoin, network ?? BITCOIN_NETWORK.MAINNET)}\n`;
}

/**
 * Picks the error lines of a run, the error emoji in front of each removed.
 *
 * @param {string} stderr - Everything written to stderr, without colour.
 *
 * @returns {string[]} The lines that start with the error emoji and `Error:`, in order, each starting with `Error:`.
 */
export function errorLines(stderr: string): string[] {
  const prefix = `${EMOJI.error} `;
  return stderr
    .split('\n')
    .filter((line) => line.startsWith(`${prefix}Error:`))
    .map((line) => line.slice(prefix.length));
}
