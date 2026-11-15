import { painterFor } from '#src/terminal/painter.ts';
import { EMOJI } from '#src/terminal/style.constants.ts';
import { sectionHeading } from '#src/terminal/layout.ts';
import type { CardInfo } from '#src/device/yubikey.types.ts';
import { readMaskedInput } from '#src/terminal/tty-input.ts';
import type { PromptIo } from '#src/terminal/terminal.types.ts';
import { askYesNo } from '#src/features/setup/setup-confirm.ts';
import { retryEntry } from '#src/features/setup/entry-retry.ts';
import { confirmPinTries } from '#src/features/common/pin-tries.ts';
import { PRINTABLE_ASCII } from '#src/terminal/terminal.constants.ts';
import type { PinReference } from '#src/protocol/openpgp/card.types.ts';
import { EntryRefusedError } from '#src/terminal/entry-refused-error.ts';
import { isValidAdminPinLength } from '#src/protocol/openpgp/openpgp-validators.ts';
import { PW3_MAX_LENGTH, DEFAULT_ADMIN_PIN } from '#src/protocol/openpgp/openpgp.constants.ts';
import type { PinPlan, SettingsPlan, ConfirmedEntryRequest } from '#src/features/setup/setup.types.ts';
import {
  NEW_PIN_RULES,
  ADMIN_PIN_PROMPT,
  PASSPHRASE_TITLE,
  PASSPHRASE_REQUEST,
  PASSPHRASE_QUESTION,
  PASSPHRASE_MAX_LENGTH,
  ENTRIES_DIFFER_MESSAGE,
  PASSPHRASE_EXPLANATION,
  ADMIN_PIN_LENGTH_MESSAGE,
  PASSPHRASE_LENGTH_MESSAGE,
  PASSPHRASE_NOT_ASCII_MESSAGE,
} from '#src/features/setup/setup.constants.ts';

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
  const { prompt, repeatPrompt, label, maxBytes } = request;
  const first = await readMaskedInput(io.terminal, io.stderr, { prompt, label, maxBytes });
  let second: Buffer | undefined;
  try {
    second = await readMaskedInput(io.terminal, io.stderr, { prompt: repeatPrompt, label, maxBytes });
    if (!first.equals(second)) {
      throw new EntryRefusedError(ENTRIES_DIFFER_MESSAGE);
    }
    validate(first);
    return first;
  } catch (error) {
    first.fill(0);
    throw error;
  } finally {
    second?.fill(0);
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
    throw new EntryRefusedError(PASSPHRASE_LENGTH_MESSAGE);
  }
  if (entry.some((byte) => byte < PRINTABLE_ASCII.FIRST || byte > PRINTABLE_ASCII.LAST)) {
    throw new EntryRefusedError(PASSPHRASE_NOT_ASCII_MESSAGE);
  }
}

/**
 * Asks whether to set a new PIN (default yes) and, if so, reads it, offering to type it again each time it is
 * refused (3 attempts in all). A required PIN is read without asking.
 *
 * @param {PinReference} reference - Which PIN is being changed.
 * @param {boolean} required - Whether the new PIN must be set (KDF turned on, or the factory admin PIN typed).
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<Buffer | undefined>} The new PIN bytes (the caller must zero them), or `undefined` if declined.
 * @throws {Error} If the PIN is refused 3 times, or refused and the user declines to try again.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
async function offerNewPin(reference: PinReference, required: boolean, io: PromptIo): Promise<Buffer | undefined> {
  const question = `Set a new ${NEW_PIN_RULES[reference].name}?`;
  const wanted = required || (await askYesNo(question, true, io));
  if (!wanted) {
    return undefined;
  }
  return await retryEntry(() => readNewPin(reference, io), io);
}

/**
 * Reads the admin PIN already on the card once and checks its length (nothing is sent to the card).
 *
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<Buffer>} The admin PIN bytes; the caller must zero them. A refused PIN is zeroed already.
 * @throws {EntryRefusedError} If the PIN is not 8 to 127 bytes.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
async function readAdminPin(io: PromptIo): Promise<Buffer> {
  const adminPin = await readMaskedInput(io.terminal, io.stderr, {
    prompt: ADMIN_PIN_PROMPT,
    label: 'Admin PIN',
    maxBytes: PW3_MAX_LENGTH,
  });
  if (!isValidAdminPinLength(adminPin.length)) {
    adminPin.fill(0);
    throw new EntryRefusedError(ADMIN_PIN_LENGTH_MESSAGE);
  }
  return adminPin;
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
  const { name, minLength, maxLength, defaultPin } = NEW_PIN_RULES[reference];
  const factoryPin = Buffer.from(defaultPin);
  return await readConfirmed(
    io,
    { prompt: `New ${name}: `, repeatPrompt: `Repeat the new ${name}: `, label: `New ${name}`, maxBytes: maxLength },
    (entry) => {
      if (entry.length < minLength || entry.length > maxLength) {
        throw new EntryRefusedError(`The new ${name} must be ${minLength} to ${maxLength} bytes`);
      }
      if (entry.equals(factoryPin)) {
        throw new EntryRefusedError(`The new ${name} must not be the factory default`);
      }
    },
  );
}

/**
 * Collects the PINs: the admin PIN on the card, then a new admin PIN and a new user PIN. Each new PIN is asked for
 * (default yes), or required without asking when the KDF is turned on; a new admin PIN is also required when the
 * factory admin PIN was typed. A refused entry (wrong length, mismatch, factory default) can be typed again, 3
 * attempts in all; a wrong admin PIN is only found by the card, when it is written.
 *
 * @param {CardInfo} info - What the card reports now (admin PIN tries left).
 * @param {SettingsPlan} settings - The chosen settings; turning on the KDF forces both new PINs.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<PinPlan>} The PINs; the caller must zero every buffer in it. On a throw, all are zeroed already.
 * @throws {Error} If the admin PIN is blocked or the last try is not confirmed, or an entry is refused 3 times (or
 * refused and the user declines to try again).
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function readPinPlan(info: CardInfo, settings: SettingsPlan, io: PromptIo): Promise<PinPlan> {
  await confirmPinTries(info.adminPinTriesLeft, io, 'admin');
  const adminPin = await retryEntry(() => readAdminPin(io), io);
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
 * Explains the optional BIP-39 passphrase and, if the user wants one, reads it twice, offering to type it again each
 * time it is refused (3 attempts in all).
 *
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<Buffer | undefined>} The passphrase bytes (the caller must zero them), or `undefined` for none.
 * @throws {Error} If the passphrase is refused 3 times (entries differ, empty, too long or not printable ASCII), or
 * refused and the user declines to try again.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function askPassphrase(io: PromptIo): Promise<Buffer | undefined> {
  const paint = painterFor(io.stderr);
  io.stderr.write(
    `${sectionHeading(`${EMOJI.passphrase} ${PASSPHRASE_TITLE}`, paint)}${paint(PASSPHRASE_EXPLANATION, 'muted')}`,
  );
  if (!(await askYesNo(PASSPHRASE_QUESTION, false, io))) {
    return undefined;
  }
  return await retryEntry(() => readConfirmed(io, PASSPHRASE_REQUEST, assertValidPassphrase), io);
}
