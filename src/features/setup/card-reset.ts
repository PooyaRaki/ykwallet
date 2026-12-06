import { readCardInfo } from '#src/device/card-info.ts';
import type { Transmit } from '#src/protocol/apdu/apdu.types.ts';
import { errorMessage } from '#src/shared/text/error-message.ts';
import { readSlotIdentity } from '#src/device/yubikey-discovery.ts';
import type { RandomBytes } from '#src/shared/secrets/random.types.ts';
import { FACTORY_PIN_TRIES } from '#src/features/setup/card-reset.constants.ts';
import { CARD_RESET_MESSAGES } from '#src/features/setup/card-reset.messages.ts';
import { sendWrongPin, activateOpenPgp, terminateOpenPgp } from '#src/protocol/openpgp/openpgp-reset-commands.ts';

/**
 * Spends the user PIN's remaining tries with random PINs, one VERIFY at a time.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {number} triesLeft - User PIN tries the card reported (0 sends nothing).
 * @param {RandomBytes} random - Source of the random PINs.
 *
 * @throws {ApduStatusError} If the card answers a VERIFY with anything but a wrong-PIN or blocked status.
 */
async function spendUserPinTries(transmit: Transmit, triesLeft: number, random: RandomBytes): Promise<void> {
  if (triesLeft <= 0) {
    return;
  }
  await sendWrongPin(transmit, 'user', random);
  await spendUserPinTries(transmit, triesLeft - 1, random);
}

/**
 * Blocks the user PIN and checks the card reports it blocked. Nothing is deleted yet, so any failure here is safe.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {number} triesLeft - User PIN tries the card reports.
 * @param {RandomBytes} random - Source of the wrong PINs.
 *
 * @throws {Error} `CARD_RESET_MESSAGES.resetStopped` (with the card's own reason) if the PIN could not be blocked.
 */
async function blockUserPin(transmit: Transmit, triesLeft: number, random: RandomBytes): Promise<void> {
  try {
    await spendUserPinTries(transmit, triesLeft, random);
  } catch (error) {
    throw new Error(CARD_RESET_MESSAGES.resetStoppedBecause(CARD_RESET_MESSAGES.resetStopped, errorMessage(error)), {
      cause: error,
    });
  }
  if ((await readCardInfo(transmit)).pinTriesLeft !== 0) {
    throw new Error(CARD_RESET_MESSAGES.resetStopped);
  }
}

/**
 * Checks that the card is in its factory state after the reset: an empty signature slot and every try back.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 *
 * @throws {Error} `CARD_RESET_MESSAGES.resetUnfinished` if the slot holds a key or a PIN has fewer than 3 tries.
 */
async function assertFactoryState(transmit: Transmit): Promise<void> {
  const { info, address } = await readSlotIdentity(transmit);
  const triesRestored = info.pinTriesLeft === FACTORY_PIN_TRIES && info.adminPinTriesLeft === FACTORY_PIN_TRIES;
  if (address !== undefined || !triesRestored) {
    throw new Error(CARD_RESET_MESSAGES.resetUnfinished);
  }
}

/**
 * Wipes the OpenPGP application of a card whose admin PIN is blocked, the way `ykman openpgp reset` does: it blocks
 * the user PIN with random PINs, sends TERMINATE DF and ACTIVATE FILE, and checks the card comes back blank. Every
 * OpenPGP key on the card is deleted and both PINs return to the factory values.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card (an open setup session, OpenPGP selected).
 * @param {RandomBytes} random - Source of the random PINs that block the user PIN.
 *
 * @throws {Error} `CARD_RESET_MESSAGES.resetRefused`, before anything is sent but reads, if the admin PIN has tries left.
 * @throws {Error} `CARD_RESET_MESSAGES.resetStopped` if the user PIN could not be blocked (nothing deleted).
 * @throws {Error} `CARD_RESET_MESSAGES.resetUnfinished` if the card does not read back blank; any other card error.
 */
export async function resetOpenPgpCard(transmit: Transmit, random: RandomBytes): Promise<void> {
  const info = await readCardInfo(transmit);
  if (info.adminPinTriesLeft !== 0) {
    throw new Error(CARD_RESET_MESSAGES.resetRefused);
  }
  await blockUserPin(transmit, info.pinTriesLeft, random);
  await terminateOpenPgp(transmit);
  await activateOpenPgp(transmit);
  await assertFactoryState(transmit);
}
