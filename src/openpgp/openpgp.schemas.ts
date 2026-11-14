import { z } from 'zod';
import { secp256k1 } from '@noble/curves/secp256k1';
import { bufferOfLength, bufferSchema } from '../utils/buffer.schemas.ts';
import { SCALAR_BYTES } from '../signature/signature.constants.ts';
import {
  PW1_MAX_LENGTH,
  PW1_MIN_LENGTH,
  UNCOMPRESSED_POINT_BYTES,
  UNCOMPRESSED_POINT_PREFIX,
} from './openpgp.constants.ts';

/**
 * Checks that an encoded point lies on secp256k1 (and is not the point at infinity).
 *
 * @param point - Encoded EC point.
 * @returns True if the point decodes and passes noble's validity checks.
 */
function isOnSecp256k1(point: Buffer): boolean {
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
 * @param byteLength - PIN length in bytes.
 * @returns True if the length is within 6–127 bytes.
 */
function isValidPinLength(byteLength: number): boolean {
  return byteLength >= PW1_MIN_LENGTH && byteLength <= PW1_MAX_LENGTH;
}

/** The OpenPGP user PIN (PW1): 6–127 UTF-8 bytes. */
export const pinSchema = z.string().refine((pin) => isValidPinLength(Buffer.byteLength(pin, 'utf8')), {
  message: `PIN must be ${PW1_MIN_LENGTH}–${PW1_MAX_LENGTH} bytes`,
});

/** The raw OpenPGP user PIN (PW1) as bytes, checked before any KDF is applied: 6–127 bytes. */
export const pinBytesSchema = bufferSchema.refine((pin) => isValidPinLength(pin.length), {
  message: `PIN must be ${PW1_MIN_LENGTH}–${PW1_MAX_LENGTH} bytes`,
});

/** The digest sent to the card for signing. */
export const digestSchema = bufferOfLength(SCALAR_BYTES);

/** The uncompressed secp256k1 public key point returned by the card (`04 ‖ x ‖ y`), which must lie on the curve. */
export const ecPointSchema = bufferOfLength(UNCOMPRESSED_POINT_BYTES)
  .refine((point) => point.at(0) === UNCOMPRESSED_POINT_PREFIX, {
    message: 'EC point must be uncompressed (start with 04)',
  })
  .refine(isOnSecp256k1, { message: 'EC point is not on secp256k1' });
