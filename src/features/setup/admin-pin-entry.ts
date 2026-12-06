import type { Hex } from 'viem';
import { painterFor } from '#src/terminal/painter.ts';
import { readCardInfo } from '#src/device/card-info.ts';
import { EMOJI } from '#src/terminal/style.constants.ts';
import { readMaskedInput } from '#src/terminal/tty-input.ts';
import type { PromptIo } from '#src/terminal/terminal.types.ts';
import { retryEntry } from '#src/features/setup/entry-retry.ts';
import type { Transmit } from '#src/protocol/apdu/apdu.types.ts';
import { isPinRefusal } from '#src/protocol/apdu/pin-refusal.ts';
import { showWipeWarning } from '#src/features/setup/wipe-warning.ts';
import { SETUP_MESSAGES } from '#src/features/setup/setup.messages.ts';
import type { AdminPinEntry } from '#src/features/setup/setup.types.ts';
import type { KdfParameters } from '#src/protocol/openpgp/card.types.ts';
import { EntryRefusedError } from '#src/terminal/entry-refused-error.ts';
import type { CardInfo, SlotIdentity } from '#src/device/yubikey.types.ts';
import { PW3_MAX_LENGTH } from '#src/protocol/openpgp/openpgp.constants.ts';
import { CARD_RESET_MESSAGES } from '#src/features/setup/card-reset.messages.ts';
import { verifyAdminPin } from '#src/protocol/openpgp/openpgp-admin-commands.ts';
import { isValidAdminPinLength } from '#src/protocol/openpgp/openpgp-validators.ts';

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
    prompt: SETUP_MESSAGES.adminPinPrompt,
    label: SETUP_MESSAGES.adminPinLabel,
    maxBytes: PW3_MAX_LENGTH,
  });
  if (!isValidAdminPinLength(adminPin.length)) {
    adminPin.fill(0);
    throw new EntryRefusedError(SETUP_MESSAGES.adminPinLength);
  }
  return adminPin;
}

/**
 * Prints how many admin PIN tries the card has left, or, before the final try, the red box that warns a wrong PIN
 * wipes the card.
 *
 * @param {number} triesLeft - Admin PIN tries the card reports (at least 1).
 * @param {Hex | undefined} address - Address of the key in the signature slot, or `undefined` for an empty slot.
 * @param {PromptIo} io - Provides the stream to print to.
 */
function showTriesLeft(triesLeft: number, address: Hex | undefined, io: PromptIo): void {
  if (triesLeft === 1) {
    showWipeWarning('lastTry', address, io);
    return;
  }
  io.stderr.write(`${EMOJI.tries} ${CARD_RESET_MESSAGES.adminTriesLabel}: ${triesLeft}\n`);
}

/**
 * Sends the typed admin PIN to the card.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {Buffer} adminPin - The PIN; zeroed here when the card refuses it.
 * @param {KdfParameters} kdf - The card's KDF parameters.
 *
 * @returns {Promise<boolean>} `true` when the card accepted it, `false` for a wrong PIN.
 * @throws {Error} Any other card failure (the PIN is zeroed first).
 */
async function cardAccepts(transmit: Transmit, adminPin: Buffer, kdf: KdfParameters): Promise<boolean> {
  try {
    await verifyAdminPin(transmit, adminPin, kdf);
    return true;
  } catch (error) {
    adminPin.fill(0);
    if (isPinRefusal(error)) {
      return false;
    }
    throw error;
  }
}

/**
 * Asks for the admin PIN with a known number of tries left, and again after each wrong PIN while tries are left.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {SlotIdentity} slot - The card info (KDF) and the address of the key in the signature slot.
 * @param {number} triesLeft - Admin PIN tries left, as the card reported them.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<AdminPinEntry>} The accepted PIN, or `blocked` once no try is left (`warned` after the final try).
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
async function askAdminPin(
  transmit: Transmit,
  slot: SlotIdentity,
  triesLeft: number,
  io: PromptIo,
): Promise<AdminPinEntry> {
  if (triesLeft <= 0) {
    return { kind: 'blocked', warned: false };
  }
  showTriesLeft(triesLeft, slot.address, io);
  const adminPin = await retryEntry(() => readAdminPin(io), io);
  if (await cardAccepts(transmit, adminPin, slot.info.kdf)) {
    return { kind: 'verified', adminPin };
  }
  io.stderr.write(`${painterFor(io.stderr)(`${EMOJI.unavailable} ${CARD_RESET_MESSAGES.wrongAdminPin}`, 'warning')}\n`);
  if (triesLeft === 1) {
    return { kind: 'blocked', warned: true };
  }
  const reported = (await readCardInfo(transmit)).adminPinTriesLeft;
  return await askAdminPin(transmit, slot, Math.min(reported, triesLeft - 1), io);
}

/**
 * Reads the admin PIN and has the card check it at once. A wrong PIN is asked again, with the tries the card reports
 * (they survive a restart: only a correct PIN restores them). Before the final try a red box warns that a wrong PIN
 * wipes the card; no confirmation is asked. An entry of the wrong length is refused without spending a try.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card (an open setup session).
 * @param {CardInfo} info - What the card reported (admin PIN tries left, KDF).
 * @param {Hex | undefined} address - Address of the key in the signature slot, or `undefined` for an empty slot.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<AdminPinEntry>} The accepted PIN (the caller zeroes it), or `blocked`: `warned` after a wrong final
 * try shown with the warning, not `warned` when the card reads 0 tries without it.
 * @throws {Error} A card failure other than a wrong PIN, or an entry refused 3 times for its length.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function readCheckedAdminPin(
  transmit: Transmit,
  info: CardInfo,
  address: Hex | undefined,
  io: PromptIo,
): Promise<AdminPinEntry> {
  return await askAdminPin(transmit, { info, address }, info.adminPinTriesLeft, io);
}
