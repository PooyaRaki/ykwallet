import { hexBytes } from '#src/testing/hex-bytes.ts';
import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import type { Recorded, FakeSetupCard } from '#src/testing/testing.types.ts';
import { FAKE_CARD_RESPONSE, SETUP_WRITE_HEADER } from '#src/testing/testing.constants.ts';

/**
 * Builds a transmit that answers every APDU with the same response.
 *
 * @param {string} response - The raw response, as spaced hex.
 *
 * @returns {Recorded} The transmit function, the APDUs it received, and copies taken on receipt.
 */
export function answering(response: string): Recorded {
  const live: Buffer[] = [];
  const copies: Buffer[] = [];
  /**
   * Records the APDU (and a copy of it, to compare after zeroing) and answers.
   *
   * @param {Buffer} apdu - The command APDU.
   *
   * @returns {Promise<Buffer>} The fixed response.
   */
  const transmit: Transmit = (apdu: Buffer): Promise<Buffer> => {
    live.push(apdu);
    copies.push(Buffer.from(apdu));
    return Promise.resolve(hexBytes(response));
  };
  return { transmit, live, copies };
}

/**
 * Wraps a card so chosen commands get a fixed answer instead of reaching it, as a misbehaving card would.
 *
 * @param {Transmit} transmit - The card every other command goes to.
 * @param {Readonly<Record<string, string>>} answers - Status word in hex (`'6A80'`) per command header in upper-case
 * hex (`'00200081'`); a listed command never reaches the card.
 *
 * @returns {Transmit} Sends one APDU, answering the listed headers itself.
 */
export function answerInstead(transmit: Transmit, answers: Readonly<Record<string, string>>): Transmit {
  return (apdu: Buffer): Promise<Buffer> => {
    const answer = answers[apdu.subarray(0, 4).toString('hex').toUpperCase()];
    return answer === undefined ? transmit(apdu) : Promise.resolve(Buffer.from(answer, 'hex'));
  };
}

/**
 * Wraps a fake setup card so its admin PIN counter drops straight to 0 on any wrong admin PIN, as an odd or hostile
 * card might: the try spent is then not the one setup warned about.
 *
 * @param {FakeSetupCard} card - The card to wrap; its state is changed in place.
 *
 * @returns {Transmit} Sends one APDU to the card, blocking the admin PIN after a wrong one.
 */
export function blockingOnWrongAdminPin(card: FakeSetupCard): Transmit {
  return async (apdu: Buffer): Promise<Buffer> => {
    const isAdminVerify = apdu.subarray(0, 4).toString('hex').toUpperCase() === SETUP_WRITE_HEADER.VERIFY_PW3;
    const response = await card.transmit(apdu);
    if (isAdminVerify && response.subarray(-2).toString('hex') !== '9000') {
      const { state } = card;
      state.adminPinTries = 0;
      return Buffer.from(FAKE_CARD_RESPONSE.NO_TRY_LEFT);
    }
    return response;
  };
}
