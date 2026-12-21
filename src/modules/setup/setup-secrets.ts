import { painterFor } from '#src/core/terminal/painter.ts';
import { retryEntry } from '#src/core/terminal/entry-retry.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { readMaskedInput } from '#src/core/terminal/tty-input.ts';
import { isAnsweredYes } from '#src/core/terminal/yes-no-prompt.ts';
import type { PromptIo } from '#src/core/terminal/terminal.types.ts';
import { PRINTABLE_ASCII } from '#src/shared/text/text.constants.ts';
import { CRYPTO_MESSAGES } from '#src/core/crypto/crypto.messages.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import type { PinReference } from '#src/core/openpgp/openpgp.types.ts';
import { emojiTitle, sectionHeading } from '#src/core/terminal/layout.ts';
import { DEFAULT_ADMIN_PIN } from '#src/core/openpgp/openpgp.constants.ts';
import { EntryRefusedError } from '#src/core/terminal/entry-refused-error.ts';
import { NEW_PIN_RULES, PASSPHRASE_MAX_LENGTH } from '#src/modules/setup/setup.constants.ts';
import type { PinPlan, SeedOrigin, SettingsPlan, ConfirmedEntryRequest } from '#src/modules/setup/setup.types.ts';

/**
 * Reads a secret again and checks it against the first entry; the second entry is zeroed on every path.
 *
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 * @param {ConfirmedEntryRequest} request - The repeat prompt, the label and the maximum length.
 * @param {Buffer} first - The first entry; left unchanged, the caller zeroes it.
 * @param {(entry: Buffer) => void} validate - Throws {@link EntryRefusedError} if the entry is not acceptable.
 *
 * @throws {EntryRefusedError} "The two entries do not match", an entry too long, or what `validate` throws.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
async function confirmEntry(
  io: PromptIo,
  request: ConfirmedEntryRequest,
  first: Buffer,
  validate: (entry: Buffer) => void,
): Promise<void> {
  const { repeatPrompt, label, maxBytes } = request;
  const second = await readMaskedInput(io.terminal, io.stderr, { prompt: repeatPrompt, label, maxBytes });
  try {
    if (!first.equals(second)) {
      throw new EntryRefusedError(SETUP_MESSAGES.entriesDiffer);
    }
  } finally {
    second.fill(0);
  }
  validate(first);
}

/**
 * Reads a secret twice and checks it. Every buffer that is not returned is zeroed, also when a read or a check throws.
 *
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 * @param {ConfirmedEntryRequest} request - Prompts and the maximum length.
 * @param {(entry: Buffer) => void} validate - Throws {@link EntryRefusedError} if the entry is not acceptable; it
 * must not put the entry into the error.
 *
 * @returns {Promise<Buffer>} The first entry; the caller must zero it.
 * @throws {EntryRefusedError} "The two entries do not match", an entry too long, or what `validate` throws.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
async function readConfirmed(
  io: PromptIo,
  request: ConfirmedEntryRequest,
  validate: (entry: Buffer) => void,
): Promise<Buffer> {
  const { prompt, label, maxBytes } = request;
  const first = await readMaskedInput(io.terminal, io.stderr, { prompt, label, maxBytes });
  try {
    await confirmEntry(io, request, first, validate);
    return first;
  } catch (error) {
    first.fill(0);
    throw error;
  }
}

/**
 * Checks a passphrase: 1 to 256 bytes, every byte printable ASCII.
 *
 * @param {Buffer} entry - The passphrase bytes; not changed.
 *
 * @throws {EntryRefusedError} If the length or a byte is out of range (the message never includes the passphrase).
 */
function assertValidPassphrase(entry: Buffer): void {
  if (entry.length === 0 || entry.length > PASSPHRASE_MAX_LENGTH) {
    throw new EntryRefusedError(SETUP_MESSAGES.passphraseLength);
  }
  if (entry.some((byte) => byte < PRINTABLE_ASCII.FIRST || byte > PRINTABLE_ASCII.LAST)) {
    throw new EntryRefusedError(CRYPTO_MESSAGES.passphraseNotAscii);
  }
}

/**
 * Asks whether to set a new PIN (default yes) and, if so, reads it, offering to type it again each time it is
 * refused (3 attempts in all). A required PIN is read without asking.
 *
 * @param {PinReference} reference - Which PIN is being changed.
 * @param {boolean} isRequired - Whether the new PIN must be set (KDF turned on, or the factory admin PIN typed).
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<Buffer | undefined>} The new PIN bytes (the caller must zero them), or `undefined` if declined.
 * @throws {Error} If the PIN is refused 3 times, or refused and the user declines to try again.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
async function offerNewPin(reference: PinReference, isRequired: boolean, io: PromptIo): Promise<Buffer | undefined> {
  const question = SETUP_MESSAGES.newPinQuestion(SETUP_MESSAGES.pinName[reference]);
  const wanted = isRequired || (await isAnsweredYes(question, true, io));
  if (!wanted) {
    return undefined;
  }
  return await retryEntry(() => readNewPin(reference, io), io);
}

/**
 * Reads a new PIN twice and checks its length and that it is not the factory PIN.
 *
 * @param {PinReference} reference - Which PIN is being chosen.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<Buffer>} The new PIN bytes; the caller must zero them.
 * @throws {EntryRefusedError} If the entries differ, the length is out of range or the PIN is the factory default.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function readNewPin(reference: PinReference, io: PromptIo): Promise<Buffer> {
  const { minLength, maxLength, defaultPin } = NEW_PIN_RULES[reference];
  const name = SETUP_MESSAGES.pinName[reference];
  const factoryPin = Buffer.from(defaultPin);
  return await readConfirmed(
    io,
    {
      prompt: SETUP_MESSAGES.newPinPrompt(name),
      repeatPrompt: SETUP_MESSAGES.newPinRepeatPrompt(name),
      label: SETUP_MESSAGES.newPinLabel(name),
      maxBytes: maxLength,
    },
    (entry) => {
      if (entry.length < minLength || entry.length > maxLength) {
        throw new EntryRefusedError(SETUP_MESSAGES.newPinLength(name, minLength, maxLength));
      }
      if (entry.equals(factoryPin)) {
        throw new EntryRefusedError(SETUP_MESSAGES.newPinIsFactory(name));
      }
    },
  );
}

/**
 * Collects the new PINs, given the admin PIN the card has accepted. Each new PIN is asked for (default yes), or
 * required without asking when the KDF is turned on; a new admin PIN is also required when the factory admin PIN was
 * typed. A refused entry (wrong length, mismatch, factory default) can be typed again, 3 attempts in all.
 *
 * @param {Buffer} adminPin - The admin PIN the card accepted; it becomes part of the plan, or is zeroed on a throw.
 * @param {SettingsPlan} settings - The chosen settings; turning on the KDF forces both new PINs.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<PinPlan>} The PINs; the caller must zero every buffer in it. On a throw, all are zeroed already.
 * @throws {Error} If an entry is refused 3 times.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function readPinPlan(adminPin: Buffer, settings: SettingsPlan, io: PromptIo): Promise<PinPlan> {
  let newAdminPin: Buffer | undefined;
  try {
    const isFactoryAdminPin = adminPin.equals(Buffer.from(DEFAULT_ADMIN_PIN));
    newAdminPin = await offerNewPin('admin', settings.enableKdf || isFactoryAdminPin, io);
    const newUserPin = await offerNewPin('user', settings.enableKdf, io);
    return { adminPin, newAdminPin, newUserPin };
  } catch (error) {
    adminPin.fill(0);
    newAdminPin?.fill(0);
    throw error;
  }
}

/**
 * Explains the BIP-39 passphrase, which every seed-backed key requires, and reads it twice, offering to type it again
 * each time it is refused (3 attempts in all). There is no way to skip it.
 *
 * @param {SeedOrigin} origin - A new seed or a restored one; picks the explanation.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<Buffer>} The passphrase bytes; the caller must zero them.
 * @throws {Error} If the passphrase is refused 3 times (entries differ, empty, too long or not printable ASCII), or
 * refused and the user declines to try again.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function askPassphrase(origin: SeedOrigin, io: PromptIo): Promise<Buffer> {
  const paint = painterFor(io.stderr);
  io.stderr.write(
    `${sectionHeading(emojiTitle(EMOJI.passphrase, SETUP_MESSAGES.passphraseTitle), paint)}${paint(SETUP_MESSAGES.passphraseExplanation[origin], 'muted')}`,
  );
  return await retryEntry(
    () =>
      readConfirmed(
        io,
        { ...SETUP_MESSAGES.passphraseRequest, maxBytes: PASSPHRASE_MAX_LENGTH },
        assertValidPassphrase,
      ),
    io,
  );
}
