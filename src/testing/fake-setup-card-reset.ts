import { hexBytes } from '#src/testing/hex-bytes.ts';
import type { FakeSetupCardState } from '#src/testing/testing.types.ts';
import { FAKE_PIN_TRIES, FAKE_CARD_RESPONSE } from '#src/testing/testing.constants.ts';
import { DEFAULT_USER_PIN, DEFAULT_ADMIN_PIN, FINGERPRINT_LENGTH } from '#src/core/openpgp/openpgp.constants.ts';

/**
 * Puts a terminated card back in its factory state: no key, KDF off, touch off, the PIN valid for several
 * signatures, and the factory PINs with all their tries.
 *
 * @param {FakeSetupCardState} state - The card state; updated in place.
 */
function activate(state: FakeSetupCardState): void {
  Object.assign(state, {
    adminVerifier: Buffer.from(DEFAULT_ADMIN_PIN),
    userVerifier: Buffer.from(DEFAULT_USER_PIN),
    adminPinTries: FAKE_PIN_TRIES,
    userPinTries: FAKE_PIN_TRIES,
    terminated: false,
    adminVerified: false,
    kdfDo: hexBytes('81 01 00'),
    attributes: undefined,
    publicKey: undefined,
    fingerprint: Buffer.alloc(FINGERPRINT_LENGTH),
    generationTime: undefined,
    uif: hexBytes('00 20'),
    authUif: hexBytes('00 20'),
    authAttributes: undefined,
    authPublicKey: undefined,
    authFingerprint: Buffer.alloc(FINGERPRINT_LENGTH),
    authGenerationTime: undefined,
    pinValidity: 0x01,
    resettingCode: undefined,
  } satisfies FakeSetupCardState);
}

/**
 * Answers TERMINATE DF: accepted once the admin PIN is blocked (or verified), as on a real card.
 *
 * @param {FakeSetupCardState} state - The card state; updated in place.
 *
 * @returns {Buffer} The response.
 */
export function terminate(state: FakeSetupCardState): Buffer {
  if (state.adminPinTries > 0 && !state.adminVerified) {
    return FAKE_CARD_RESPONSE.SECURITY_NOT_SATISFIED;
  }
  state.terminated = true;
  return FAKE_CARD_RESPONSE.OK;
}

/**
 * Answers a command while the card is terminated: SELECT, and ACTIVATE FILE, which brings it back.
 *
 * @param {FakeSetupCardState} state - The card state; updated in place.
 * @param {string} header - CLA INS P1 P2 as upper-case hex.
 *
 * @returns {Buffer} The response.
 */
export function answerTerminated(state: FakeSetupCardState, header: string): Buffer {
  if (header === '00A40400') {
    return FAKE_CARD_RESPONSE.OK;
  }
  if (header === '00440000') {
    activate(state);
    return FAKE_CARD_RESPONSE.OK;
  }
  return FAKE_CARD_RESPONSE.TERMINATED;
}
