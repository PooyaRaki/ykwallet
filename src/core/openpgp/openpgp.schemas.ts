import { z } from 'zod';
import { SCALAR_BYTES } from '#src/core/crypto/crypto.constants.ts';
import { OPENPGP_MESSAGES } from '#src/core/openpgp/openpgp.messages.ts';
import type { PwStatus, KdfHashAlgorithm } from '#src/core/openpgp/openpgp.types.ts';
import { bufferSchema, bufferOfLength } from '#src/shared/encoding/encoding.schemas.ts';
import { isOnSecp256k1, isValidPinLength, isValidAdminPinLength } from '#src/core/openpgp/openpgp-validators.ts';
import {
  AID_LENGTH,
  KDF_HASH_ID,
  OPENPGP_AID,
  PW1_VALIDITY,
  KDF_SALT_LENGTH,
  PW_STATUS_LAYOUT,
  AID_SERIAL_LENGTH,
  AID_SERIAL_OFFSET,
  UNCOMPRESSED_POINT_BYTES,
  UNCOMPRESSED_POINT_PREFIX,
  KDF_ITERATION_COUNT_LENGTH,
} from '#src/core/openpgp/openpgp.constants.ts';

/** The raw OpenPGP user PIN (PW1) as bytes, checked before any KDF is applied: 6–127 bytes. */
export const pinBytesSchema = bufferSchema.refine((pin) => isValidPinLength(pin.length), {
  message: OPENPGP_MESSAGES.pinLength,
});

/** The raw OpenPGP admin PIN (PW3) as bytes, checked before any KDF is applied: 8–127 bytes. */
export const adminPinBytesSchema = bufferSchema.refine((pin) => isValidAdminPinLength(pin.length), {
  message: OPENPGP_MESSAGES.adminPinLength,
});

/** The digest sent to the card for signing. */
export const digestSchema = bufferOfLength(SCALAR_BYTES);

/** The uncompressed secp256k1 public key point returned by the card (`04 ‖ x ‖ y`), which must lie on the curve. */
export const ecPointSchema = bufferOfLength(UNCOMPRESSED_POINT_BYTES)
  .refine((point) => point.at(0) === UNCOMPRESSED_POINT_PREFIX, {
    message: OPENPGP_MESSAGES.pointNotUncompressed,
  })
  .refine(isOnSecp256k1, { message: OPENPGP_MESSAGES.pointNotOnCurve });

/** The OpenPGP application identifier (DO 4F), transformed to the card serial as 8 upper-case hex digits. */
export const aidSerialSchema = bufferOfLength(AID_LENGTH)
  .refine((aid) => aid.subarray(0, OPENPGP_AID.length).equals(OPENPGP_AID), {
    message: OPENPGP_MESSAGES.aidPrefix,
  })
  .transform((aid) =>
    aid
      .subarray(AID_SERIAL_OFFSET, AID_SERIAL_OFFSET + AID_SERIAL_LENGTH)
      .toString('hex')
      .toUpperCase(),
  );

/**
 * The PW status bytes (DO C4), 7 bytes, transformed to whether PW1 stays valid for several signatures (byte 0) and
 * the remaining tries of PW1 (byte 4), the Resetting Code (byte 5) and PW3 (byte 6).
 */
export const pwStatusSchema = bufferOfLength(PW_STATUS_LAYOUT.LENGTH)
  .refine(
    (status) => {
      const validity = status.at(PW_STATUS_LAYOUT.PW1_VALIDITY_INDEX);
      return validity === PW1_VALIDITY.ONCE || validity === PW1_VALIDITY.MULTIPLE;
    },
    { message: OPENPGP_MESSAGES.pwValidity },
  )
  .transform(
    (status): PwStatus => ({
      pinValidForMultipleSignatures: status.at(PW_STATUS_LAYOUT.PW1_VALIDITY_INDEX) === PW1_VALIDITY.MULTIPLE,
      pinTriesLeft: status.readUInt8(PW_STATUS_LAYOUT.PW1_RETRIES_INDEX),
      resettingCodeTriesLeft: status.readUInt8(PW_STATUS_LAYOUT.RESETTING_CODE_RETRIES_INDEX),
      adminPinTriesLeft: status.readUInt8(PW_STATUS_LAYOUT.PW3_RETRIES_INDEX),
    }),
  );

/** The fields of an iterated-salted S2K KDF-DO (tags 82, 83, 84 and the optional 86), decoded. */
export const iteratedSaltedS2kSchema = z.object({
  hashAlgorithm: bufferOfLength(1)
    .transform((id) => id.readUInt8(0))
    .pipe(z.union([z.literal(KDF_HASH_ID.SHA256), z.literal(KDF_HASH_ID.SHA512)]))
    .transform((id): KdfHashAlgorithm => (id === KDF_HASH_ID.SHA256 ? 'sha256' : 'sha512')),
  iterationCount: bufferOfLength(KDF_ITERATION_COUNT_LENGTH).transform((count) => count.readUInt32BE(0)),
  pw1Salt: bufferOfLength(KDF_SALT_LENGTH).transform((salt) => Buffer.from(salt)),
  pw3Salt: bufferSchema.transform((salt) => Buffer.from(salt)).optional(),
});
