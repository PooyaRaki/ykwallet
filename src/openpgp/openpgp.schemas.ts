import { z } from 'zod';
import { secp256k1 } from '@noble/curves/secp256k1';
import { bufferOfLength, bufferSchema } from '../utils/buffer.schemas.ts';
import { SCALAR_BYTES } from '../signature/signature.constants.ts';
import type { FirmwareVersion, KdfHashAlgorithm } from '../types/card.types.ts';
import {
  AID_LENGTH,
  KDF_HASH_ID,
  PW1_VALIDITY,
  KDF_SALT_LENGTH,
  AID_SERIAL_OFFSET,
  AID_SERIAL_LENGTH,
  FIRMWARE_VERSION_LENGTH,
  KDF_ITERATION_COUNT_LENGTH,
} from './card.constants.ts';
import {
  OPENPGP_AID,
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

/** The OpenPGP application identifier (DO 4F), transformed to the card serial as 8 upper-case hex digits. */
export const aidSerialSchema = bufferOfLength(AID_LENGTH)
  .refine((aid) => aid.subarray(0, OPENPGP_AID.length).equals(OPENPGP_AID), {
    message: `must start with ${OPENPGP_AID.toString('hex').toUpperCase()}`,
  })
  .transform((aid) =>
    aid
      .subarray(AID_SERIAL_OFFSET, AID_SERIAL_OFFSET + AID_SERIAL_LENGTH)
      .toString('hex')
      .toUpperCase(),
  );

/** The Yubico GET VERSION response, transformed to major.minor.patch. */
export const firmwareVersionSchema = bufferOfLength(FIRMWARE_VERSION_LENGTH).transform(
  (version): FirmwareVersion => ({
    major: version.readUInt8(0),
    minor: version.readUInt8(1),
    patch: version.readUInt8(2),
  }),
);

/** The PW status bytes (DO C4), transformed to whether PW1 stays valid for several signatures. */
export const pwStatusSchema = bufferSchema
  .refine((status) => status.at(0) === PW1_VALIDITY.ONCE || status.at(0) === PW1_VALIDITY.MULTIPLE, {
    message: 'first byte must be 00 or 01',
  })
  .transform((status) => status.at(0) === PW1_VALIDITY.MULTIPLE);

/** The fields of an iterated-salted S2K KDF-DO (tags 82, 83, 84), decoded. */
export const iteratedSaltedS2kSchema = z.object({
  hashAlgorithm: bufferOfLength(1)
    .transform((id) => id.readUInt8(0))
    .pipe(z.union([z.literal(KDF_HASH_ID.SHA256), z.literal(KDF_HASH_ID.SHA512)]))
    .transform((id): KdfHashAlgorithm => (id === KDF_HASH_ID.SHA256 ? 'sha256' : 'sha512')),
  iterationCount: bufferOfLength(KDF_ITERATION_COUNT_LENGTH).transform((count) => count.readUInt32BE(0)),
  pw1Salt: bufferOfLength(KDF_SALT_LENGTH).transform((salt) => Buffer.from(salt)),
});
