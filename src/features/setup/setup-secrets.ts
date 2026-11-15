import { painterFor } from '#src/terminal/painter.ts';
import { EMOJI } from '#src/terminal/style.constants.ts';
import { sectionHeading } from '#src/terminal/layout.ts';
import type { CardInfo } from '#src/device/yubikey.types.ts';
import { readMaskedInput } from '#src/terminal/tty-input.ts';
import type { PromptIo } from '#src/terminal/terminal.types.ts';
import { askYesNo } from '#src/features/setup/setup-confirm.ts';
import { confirmPinTries } from '#src/features/common/pin-tries.ts';
import { PRINTABLE_ASCII } from '#src/terminal/terminal.constants.ts';
import type { PinReference } from '#src/protocol/openpgp/card.types.ts';
import { isValidAdminPinLength } from '#src/protocol/openpgp/openpgp-validators.ts';
import { PW3_MAX_LENGTH, DEFAULT_ADMIN_PIN } from '#src/protocol/openpgp/openpgp.constants.ts';
import type { PinPlan, SettingsPlan, ConfirmedEntryRequest } from '#src/features/setup/setup.types.ts';
import {
  NEW_PIN_RULES,
  ADMIN_PIN_PROMPT,
  PASSPHRASE_TITLE,
  PASSPHRASE_REQUEST,
  PASSPHRASE_QUESTION,
  NEW_USER_PIN_QUESTION,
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
 * @param {(entry: Buffer) => void} validate - Throws if the entry is not acceptable; it must not put the entry into the error.
 *
 * @returns {Promise<Buffer>} The first entry; the caller must zero it.
 * @throws {Error} "The two entries do not match", or what `validate` throws.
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
      throw new Error(ENTRIES_DIFFER_MESSAGE);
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
 * @throws {Error} If the length or a byte is out of range (the message never includes the passphrase).
 */
function assertValidPassphrase(entry: Buffer): void {
  if (entry.length === 0 || entry.length > PASSPHRASE_MAX_LENGTH) {
    throw new Error(PASSPHRASE_LENGTH_MESSAGE);
  }
  if (entry.some((byte) => byte < PRINTABLE_ASCII.FIRST || byte > PRINTABLE_ASCII.LAST)) {
    throw new Error(PASSPHRASE_NOT_ASCII_MESSAGE);
  }
}

/**
 * Reads a new PIN twice and checks its length and that it is not the factory PIN.
 *
 * @param {PinReference} reference - Which PIN is being chosen.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<Buffer>} The new PIN bytes; the caller must zero them.
 * @throws {Error} If the entries differ, the length is out of range or the PIN is the factory default.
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
        throw new Error(`The new ${name} must be ${minLength} to ${maxLength} bytes`);
      }
      if (entry.equals(factoryPin)) {
        throw new Error(`The new ${name} must not be the factory default`);
      }
    },
  );
}

/**
 * Collects the PINs: the admin PIN on the card, a new admin PIN when needed, and a new user PIN when wanted.
 *
 * @param {CardInfo} info - What the card reports now (admin PIN tries left).
 * @param {SettingsPlan} settings - The chosen settings; turning on the KDF forces both new PINs.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<PinPlan>} The PINs; the caller must zero every buffer in it. On a throw, all are zeroed already.
 * @throws {Error} If the admin PIN is blocked or the last try is not confirmed, the typed admin PIN is not 8 to 127
 * bytes, or a new PIN is refused.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function readPinPlan(info: CardInfo, settings: SettingsPlan, io: PromptIo): Promise<PinPlan> {
  await confirmPinTries(info.adminPinTriesLeft, io, 'admin');
  const adminPin = await readMaskedInput(io.terminal, io.stderr, {
    prompt: ADMIN_PIN_PROMPT,
    label: 'Admin PIN',
    maxBytes: PW3_MAX_LENGTH,
  });
  let newAdminPin: Buffer | undefined;
  try {
    if (!isValidAdminPinLength(adminPin.length)) {
      throw new Error(ADMIN_PIN_LENGTH_MESSAGE);
    }
    if (settings.enableKdf || adminPin.equals(Buffer.from(DEFAULT_ADMIN_PIN))) {
      newAdminPin = await readNewPin('admin', io);
    }
    const wantsNewUserPin = settings.enableKdf || (await askYesNo(NEW_USER_PIN_QUESTION, true, io));
    const newUserPin = wantsNewUserPin ? await readNewPin('user', io) : undefined;
    return { adminPin, newAdminPin, newUserPin };
  } catch (error) {
    adminPin.fill(0);
    newAdminPin?.fill(0);
    throw error;
  }
}

/**
 * Explains the optional BIP-39 passphrase and, if the user wants one, reads it twice.
 *
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<Buffer | undefined>} The passphrase bytes (the caller must zero them), or `undefined` for none.
 * @throws {Error} If the entries differ, or the passphrase is empty, too long or not printable ASCII.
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
  return await readConfirmed(io, PASSPHRASE_REQUEST, assertValidPassphrase);
}
