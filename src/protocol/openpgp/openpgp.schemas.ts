import { z } from 'zod';
import { SCALAR_BYTES } from '#src/protocol/signature/signature.constants.ts';
import type { PwStatus, KdfHashAlgorithm } from '#src/protocol/openpgp/card.types.ts';
import { bufferSchema, bufferOfLength } from '#src/shared/encoding/buffer.schemas.ts';
import { isOnSecp256k1, isValidPinLength, isValidAdminPinLength } from '#src/protocol/openpgp/openpgp-validators.ts';
import {
  OPENPGP_AID,
  PW1_MAX_LENGTH,
  PW1_MIN_LENGTH,
  PW3_MAX_LENGTH,
  PW3_MIN_LENGTH,
  UNCOMPRESSED_POINT_BYTES,
  UNCOMPRESSED_POINT_PREFIX,
} from '#src/protocol/openpgp/openpgp.constants.ts';
import {
  AID_LENGTH,
  KDF_HASH_ID,
  PW1_VALIDITY,
  KDF_SALT_LENGTH,
  PW_STATUS_LAYOUT,
  AID_SERIAL_LENGTH,
  AID_SERIAL_OFFSET,
  KDF_ITERATION_COUNT_LENGTH,
} from '#src/protocol/openpgp/card.constants.ts';

/** The raw OpenPGP user PIN (PW1) as bytes, checked before any KDF is applied: 6–127 bytes. */
export const pinBytesSchema = bufferSchema.refine((pin) => isValidPinLength(pin.length), {
  message: `PIN must be ${PW1_MIN_LENGTH}–${PW1_MAX_LENGTH} bytes`,
});

/** The raw OpenPGP admin PIN (PW3) as bytes, checked before any KDF is applied: 8–127 bytes. */
export const adminPinBytesSchema = bufferSchema.refine((pin) => isValidAdminPinLength(pin.length), {
  message: `Admin PIN must be ${PW3_MIN_LENGTH}–${PW3_MAX_LENGTH} bytes`,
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

/**
 * The PW status bytes (DO C4), 7 bytes, transformed to whether PW1 stays valid for several signatures (byte 0) and
 * the remaining PW1 tries (byte 4) and PW3 tries (byte 6).
 */
export const pwStatusSchema = bufferOfLength(PW_STATUS_LAYOUT.LENGTH)
  .refine(
    (status) => {
      const validity = status.at(PW_STATUS_LAYOUT.PW1_VALIDITY_INDEX);
      return validity === PW1_VALIDITY.ONCE || validity === PW1_VALIDITY.MULTIPLE;
    },
    { message: 'first byte must be 00 or 01' },
  )
  .transform(
    (status): PwStatus => ({
      pinValidForMultipleSignatures: status.at(PW_STATUS_LAYOUT.PW1_VALIDITY_INDEX) === PW1_VALIDITY.MULTIPLE,
      pinTriesLeft: status.readUInt8(PW_STATUS_LAYOUT.PW1_RETRIES_INDEX),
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
