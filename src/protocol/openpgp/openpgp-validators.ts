import { secp256k1 } from '@noble/curves/secp256k1';
import {
  PW1_MAX_LENGTH,
  PW1_MIN_LENGTH,
  PW3_MAX_LENGTH,
  PW3_MIN_LENGTH,
} from '#src/protocol/openpgp/openpgp.constants.ts';

/**
 * Checks that an encoded point lies on secp256k1 (and is not the point at infinity).
 *
 * @param {Buffer} point - The encoded EC point.
 *
 * @returns {boolean} `true` for a valid curve point.
 */
export function isOnSecp256k1(point: Buffer): boolean {
  try {
    secp256k1.ProjectivePoint.fromHex(point).assertValidity();
    return true;
  } catch {
    return false;
  }
}

/**
 * Checks a PIN byte length against the limits of the OpenPGP user PIN (PW1).
 *
 * @param {number} byteLength - The PIN length in bytes.
 *
 * @returns {boolean} `true` for 6–127 bytes.
 */
export function isValidPinLength(byteLength: number): boolean {
  return byteLength >= PW1_MIN_LENGTH && byteLength <= PW1_MAX_LENGTH;
}

/**
 * Checks a PIN byte length against the limits of the OpenPGP admin PIN (PW3).
 *
 * @param {number} byteLength - The PIN length in bytes.
 *
 * @returns {boolean} `true` for 8–127 bytes.
 */
export function isValidAdminPinLength(byteLength: number): boolean {
  return byteLength >= PW3_MIN_LENGTH && byteLength <= PW3_MAX_LENGTH;
}
