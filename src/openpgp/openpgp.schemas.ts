import { z } from 'zod';
import { bufferOfLength } from '../utils/buffer.schemas.ts';
import { SCALAR_BYTES } from '../signature/signature.constants.ts';
import {
  PW1_MAX_LENGTH,
  PW1_MIN_LENGTH,
  UNCOMPRESSED_POINT_BYTES,
  UNCOMPRESSED_POINT_PREFIX,
} from './openpgp.constants.ts';

/** The OpenPGP user PIN (PW1): 6–127 UTF-8 bytes. */
export const pinSchema = z.string().refine(
  (pin) => {
    const byteLength = Buffer.byteLength(pin, 'utf8');
    return byteLength >= PW1_MIN_LENGTH && byteLength <= PW1_MAX_LENGTH;
  },
  { message: `PIN must be ${PW1_MIN_LENGTH}–${PW1_MAX_LENGTH} bytes` },
);

/** The digest sent to the card for signing. */
export const digestSchema = bufferOfLength(SCALAR_BYTES);

/** The uncompressed secp256k1 public key point returned by the card (`04 ‖ x ‖ y`). */
export const ecPointSchema = bufferOfLength(UNCOMPRESSED_POINT_BYTES).refine(
  (point) => point.at(0) === UNCOMPRESSED_POINT_PREFIX,
  { message: 'EC point must be uncompressed (start with 04)' },
);
