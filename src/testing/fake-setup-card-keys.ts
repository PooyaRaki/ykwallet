// The key slots of the fake setup card: key import and generation into the signature or the authentication slot.
import { fakeBytes } from '#src/testing/faker.ts';
import { hexBytes } from '#src/testing/hex-bytes.ts';
import { secp256k1 } from '@noble/curves/secp256k1.js';
import type { FakeSetupCardState } from '#src/testing/testing.types.ts';
import { TOUCH_OFF_UIF, FAKE_CARD_RESPONSE } from '#src/testing/testing.constants.ts';
import { KEY_SLOT, SECP256K1_KEY_BYTES, SECP256K1_ATTRIBUTES } from '#src/core/openpgp/openpgp.constants.ts';

const { OK, WRONG_DATA }: typeof FAKE_CARD_RESPONSE = FAKE_CARD_RESPONSE;

/**
 * Tells whether a slot's algorithm attributes are secp256k1, so it can take a key.
 *
 * @param {FakeSetupCardState} state - The card state.
 * @param {boolean} isAuthentication - Whether the slot is the authentication slot.
 *
 * @returns {boolean} `true` once secp256k1 attributes are written to the slot.
 */
function isSecp256k1Slot(state: FakeSetupCardState, isAuthentication: boolean): boolean {
  const attributes = isAuthentication ? state.authAttributes : state.attributes;
  return attributes?.equals(SECP256K1_ATTRIBUTES) === true;
}

/**
 * Puts a public key into a slot. As on a real YubiKey, a touch policy belongs to the key: replacing the key turns it off.
 *
 * @param {FakeSetupCardState} state - The card state; updated in place.
 * @param {boolean} isAuthentication - Whether the key goes into the authentication slot.
 * @param {Buffer} publicKey - The 65-byte public key.
 */
function storeKey(state: FakeSetupCardState, isAuthentication: boolean, publicKey: Buffer): void {
  if (isAuthentication) {
    state.authPublicKey = publicKey;
    state.authUif = Buffer.from(TOUCH_OFF_UIF);
  } else {
    state.publicKey = publicKey;
    state.uif = Buffer.from(TOUCH_OFF_UIF);
  }
}

/**
 * Tells whether a control reference template names the authentication slot (`A4 00`); anything else is the signature
 * slot, the only other one the setup allowlist lets through.
 *
 * @param {Buffer} crt - The two CRT bytes.
 *
 * @returns {boolean} `true` for the authentication slot.
 */
export function isAuthenticationCrt(crt: Buffer): boolean {
  return crt.equals(KEY_SLOT.authentication.crt);
}

/**
 * Imports the private key at the end of the extended header list into the slot its CRT names, and derives its public
 * key.
 *
 * @param {FakeSetupCardState} state - The card state; updated in place.
 * @param {Buffer} data - The command data (a copy; zeroed here): `4D 2A`, the CRT, then the key template and the key.
 *
 * @returns {Buffer} The response.
 */
export function importKey(state: FakeSetupCardState, data: Buffer): Buffer {
  const isAuthentication = isAuthenticationCrt(data.subarray(2, 4));
  const privateKey = data.subarray(data.length - SECP256K1_KEY_BYTES);
  const publicKey = Buffer.from(secp256k1.getPublicKey(privateKey, false));
  data.fill(0);
  if (!isSecp256k1Slot(state, isAuthentication)) {
    return WRONG_DATA;
  }
  storeKey(state, isAuthentication, publicKey);
  return OK;
}

/**
 * Generates a key pair in the slot the CRT names from a random private key, and answers with the public key template.
 *
 * @param {FakeSetupCardState} state - The card state; updated in place.
 * @param {Buffer} crt - The command data: the slot's CRT.
 *
 * @returns {Buffer} The response.
 */
export function generateKey(state: FakeSetupCardState, crt: Buffer): Buffer {
  const isAuthentication = isAuthenticationCrt(crt);
  if (!isSecp256k1Slot(state, isAuthentication)) {
    return WRONG_DATA;
  }
  const publicKey = Buffer.from(secp256k1.getPublicKey(fakeBytes(SECP256K1_KEY_BYTES), false));
  storeKey(state, isAuthentication, publicKey);
  return Buffer.concat([hexBytes('7F 49 43 86 41'), publicKey, OK]);
}
