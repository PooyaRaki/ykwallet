import { retryEntry } from '#src/core/terminal/entry-retry.ts';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { verifyTypedPin } from '#src/core/card/pin-verification.ts';
import type { PromptIo } from '#src/core/terminal/terminal.types.ts';
import { writeLine, painterFor } from '#src/core/terminal/painter.ts';
import type { CardInfo, PinEntry } from '#src/core/card/card.types.ts';
import { PW1_MAX_LENGTH } from '#src/core/openpgp/openpgp.constants.ts';
import { OPENPGP_MESSAGES } from '#src/core/openpgp/openpgp.messages.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import { isValidPinLength } from '#src/core/openpgp/openpgp-validators.ts';
import { EntryRefusedError } from '#src/core/terminal/entry-refused-error.ts';
import { readMaskedInput, readVisibleLine } from '#src/core/terminal/tty-input.ts';
import { SIGN_COMMANDS, CONFIG_KEY_COMMANDS } from '#src/core/apdu/apdu.constants.ts';
import { verifyUserPin, verifySigningPin } from '#src/core/openpgp/openpgp-commands.ts';
import type { PinUse, OpenCard, IdentifiedCard } from '#src/core/yubikey/yubikey.types.ts';

/**
 * Reads the user PIN masked, once, and checks its length (nothing is sent to the card).
 *
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<Buffer>} The PIN bytes; the caller must zero them. A refused PIN is zeroed already.
 * @throws {EntryRefusedError} If the PIN is not 6 to 127 bytes.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
async function readUserPin(io: PromptIo): Promise<Buffer> {
  const pin = await readMaskedInput(io.terminal, io.stderr, {
    prompt: YUBIKEY_MESSAGES.pinPrompt,
    label: YUBIKEY_MESSAGES.pinLabel,
    maxBytes: PW1_MAX_LENGTH,
  });
  if (!isValidPinLength(pin.length)) {
    pin.fill(0);
    throw new EntryRefusedError(OPENPGP_MESSAGES.pinLength);
  }
  return pin;
}

/**
 * Runs right before the PIN prompt: prints the remaining PIN tries and, on the last try, requires the user to type
 * `yes` first, so a mistyped PIN does not block the card unnoticed. A blocked PIN is refused earlier, by the card
 * policy gate; it is refused here too, as a second line of defence.
 *
 * @param {number} triesLeft - Tries the card reports as remaining for the PIN.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @throws {Error} If the PIN is blocked, or on the last try if the answer is not `yes`.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function confirmPinTries(triesLeft: number, io: PromptIo): Promise<void> {
  const line = `${EMOJI.tries} ${YUBIKEY_MESSAGES.pinTriesLabel}: ${triesLeft}`;
  io.stderr.write(`${triesLeft > 1 ? line : painterFor(io.stderr)(line, 'danger')}\n`);
  if (triesLeft === 0) {
    throw new Error(CARD_MESSAGES.pinBlocked);
  }
  if (triesLeft > 1) {
    return;
  }
  const answer = await readVisibleLine(io.terminal, io.stderr, {
    prompt: YUBIKEY_MESSAGES.lastPinTryPrompt,
    label: YUBIKEY_MESSAGES.lastPinTryLabel,
    validAnswers: [YUBIKEY_MESSAGES.lastPinTryAnswer],
  });
  if (answer !== YUBIKEY_MESSAGES.lastPinTryAnswer) {
    throw new Error(YUBIKEY_MESSAGES.pinEntryAborted);
  }
}

/**
 * Builds the PIN entry of a card session: each time, it shows the PIN tries left (asking for `yes` on the last one), then
 * reads the user PIN masked. A PIN of the wrong length is asked again without spending a try.
 *
 * Every user PIN goes through here, so a card without PIN hashing is refused here too, whatever the card policy checked
 * at discovery: the PIN never crosses USB in plaintext.
 *
 * @param {CardInfo} info - What the card in the session reports about its PIN tries and its KDF.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {PinEntry} The entry; the PIN it reads is zeroed by `verifyTypedPin`.
 * @throws {Error} `CARD_MESSAGES.kdfOff` if PIN hashing is off.
 */
function createPinEntry(info: CardInfo, io: PromptIo): PinEntry {
  if (info.kdf.kind === 'none') {
    throw new Error(CARD_MESSAGES.kdfOff);
  }
  return {
    triesLeft: info.pinTriesLeft,
    readPin: async (triesLeft: number): Promise<Buffer> => {
      await confirmPinTries(triesLeft, io);
      return await retryEntry(() => readUserPin(io), io);
    },
    onWrongPin: (): void => writeLine(io.stderr, `${EMOJI.unavailable} ${YUBIKEY_MESSAGES.wrongPin}`, 'warning'),
  };
}

/**
 * Asks for the user PIN and has the card check it: shows the tries left (asking for `yes` on the last one), reads the
 * PIN masked, and asks again after a wrong one while tries are left. The typed PIN is zeroed as soon as the card has
 * checked it; from then on only the card remembers it was right, until it is reset.
 *
 * For `both`, one typed PIN is sent for each mode. The signature mode goes first, so a wrong PIN costs one try, not two.
 *
 * @param {OpenCard<IdentifiedCard>} card - The session to unlock.
 * @param {PinUse} use - What the PIN unlocks.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @throws {Error} If PIN hashing is off, the PIN is blocked, the entry is aborted, or a card command fails.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function unlockWithPin(card: OpenCard<IdentifiedCard>, use: PinUse, io: PromptIo): Promise<void> {
  const { info } = card.identity;
  const signing = card.transmitWith(SIGN_COMMANDS);
  const other = card.transmitWith(CONFIG_KEY_COMMANDS);
  await verifyTypedPin(signing, createPinEntry(info, io), async (pin) => {
    if (use !== 'other') {
      await verifySigningPin(signing, pin, info.kdf);
    }
    if (use !== 'signature') {
      await verifyUserPin(other, pin, info.kdf);
    }
  });
}
