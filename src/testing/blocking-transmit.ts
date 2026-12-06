import type { Transmit } from '#src/protocol/apdu/apdu.types.ts';
import type { FakeSetupCard } from '#src/testing/testing.types.ts';

/** Header of VERIFY PW3, the admin PIN check. */
const VERIFY_ADMIN_PIN = '00200083';

/** Status word of a wrong PIN with no try left. */
const NO_TRY_LEFT = '63c0';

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
    const isAdminVerify = apdu.subarray(0, 4).toString('hex').toUpperCase() === VERIFY_ADMIN_PIN;
    const response = await card.transmit(apdu);
    if (isAdminVerify && response.subarray(-2).toString('hex') !== '9000') {
      card.state.adminPinTries = 0;
      return Buffer.from(NO_TRY_LEFT, 'hex');
    }
    return response;
  };
}
