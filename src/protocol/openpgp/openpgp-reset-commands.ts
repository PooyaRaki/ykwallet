import type { Transmit } from '#src/protocol/apdu/apdu.types.ts';
import { isPinRefusal } from '#src/protocol/apdu/pin-refusal.ts';
import { sendCommand } from '#src/protocol/apdu/apdu-transport.ts';
import { ApduStatusError } from '#src/protocol/apdu/apdu-response.ts';
import type { RandomBytes } from '#src/shared/secrets/random.types.ts';
import type { PinReference } from '#src/protocol/openpgp/card.types.ts';
import { OPENPGP_MESSAGES } from '#src/protocol/openpgp/openpgp.messages.ts';
import { SECURITY_STATUS_NOT_SATISFIED } from '#src/protocol/apdu/apdu.constants.ts';
import { OPENPGP_INS, OPENPGP_PARAMS, WRONG_PIN_LENGTH } from '#src/protocol/openpgp/openpgp.constants.ts';

/**
 * Says whether an error is the card's 6982 answer (security status not satisfied), which some cards give to a VERIFY
 * on a blocked PIN.
 *
 * @param {unknown} error - What a command threw.
 *
 * @returns {boolean} `true` for an `ApduStatusError` with status 6982.
 */
function isSecurityStatusRefusal(error: unknown): boolean {
  return error instanceof ApduStatusError && error.statusWord === SECURITY_STATUS_NOT_SATISFIED;
}

/**
 * Sends a VERIFY with random data, so the card counts one wrong try against the PIN. Used only to block the user PIN
 * before a card reset. The encoded APDU is zeroed afterwards.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {PinReference} reference - Which PIN to spend a try of: `user` (PW1, signing) or `admin` (PW3).
 * @param {RandomBytes} random - Source of the 8 random bytes sent as the PIN.
 *
 * @throws {ApduStatusError} If the card answers anything but a wrong-PIN (63Cx), blocked (6983) or security status
 * not satisfied (6982, as `ykman` also accepts) status.
 * @throws {Error} "The card accepted a random PIN" if it answers 9000.
 */
export async function sendWrongPin(transmit: Transmit, reference: PinReference, random: RandomBytes): Promise<void> {
  try {
    await sendCommand(transmit, {
      ins: OPENPGP_INS.VERIFY,
      params: reference === 'user' ? OPENPGP_PARAMS.VERIFY_PW1_SIGN : OPENPGP_PARAMS.VERIFY_PW3,
      data: random(WRONG_PIN_LENGTH),
      description: OPENPGP_MESSAGES.command.wrongPin,
      sensitive: true,
    });
  } catch (error) {
    if (isPinRefusal(error) || isSecurityStatusRefusal(error)) {
      return;
    }
    throw error;
  }
  throw new Error(OPENPGP_MESSAGES.randomPinAccepted);
}

/**
 * Sends TERMINATE DF, the first half of an OpenPGP reset. The card accepts it once the admin PIN is blocked.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 *
 * @throws {ApduStatusError} If the card refuses it.
 */
export async function terminateOpenPgp(transmit: Transmit): Promise<void> {
  await sendCommand(transmit, {
    ins: OPENPGP_INS.TERMINATE_DF,
    params: OPENPGP_PARAMS.RESET_APPLICATION,
    data: Buffer.alloc(0),
    description: 'TERMINATE DF',
  });
}

/**
 * Sends ACTIVATE FILE, the second half of an OpenPGP reset: the card comes back in its factory state.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 *
 * @throws {ApduStatusError} If the card refuses it.
 */
export async function activateOpenPgp(transmit: Transmit): Promise<void> {
  await sendCommand(transmit, {
    ins: OPENPGP_INS.ACTIVATE_FILE,
    params: OPENPGP_PARAMS.RESET_APPLICATION,
    data: Buffer.alloc(0),
    description: 'ACTIVATE FILE',
  });
}
