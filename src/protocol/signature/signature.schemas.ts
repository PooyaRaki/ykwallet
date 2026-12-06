import { z } from 'zod';
import { lowerCaseHex } from '#src/shared/encoding/hex.ts';
import { isValidScalar } from '#src/protocol/signature/scalar.ts';
import { bufferOfLength } from '#src/shared/encoding/buffer.schemas.ts';
import { SIGNATURE_MESSAGES } from '#src/protocol/signature/signature.messages.ts';
import {
  SCALAR_BYTES,
  RAW_SIGNATURE_BYTES,
  HASH32_DIGITS_PATTERN,
} from '#src/protocol/signature/signature.constants.ts';

/** A `0x`-prefixed 32-byte hex string (a safeTxHash), lower-cased. */
export const hash32Schema = z
  .templateLiteral(['0x', z.string().regex(HASH32_DIGITS_PATTERN)], {
    message: SIGNATURE_MESSAGES.hashFormat,
  })
  .transform(lowerCaseHex);

/** The raw r‖s signature returned by the card, with both scalars in [1, n-1]. */
export const rawSignatureSchema = bufferOfLength(RAW_SIGNATURE_BYTES).refine(
  (signature) => isValidScalar(signature.subarray(0, SCALAR_BYTES)) && isValidScalar(signature.subarray(SCALAR_BYTES)),
  { message: SIGNATURE_MESSAGES.scalarRange },
);
