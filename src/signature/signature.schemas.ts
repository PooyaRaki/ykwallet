import { z } from 'zod';
import { isValidScalar } from '#src/signature/scalar.ts';
import { lowerCaseHex } from '#src/utils/encoding/hex.ts';
import { bufferOfLength } from '#src/utils/encoding/buffer.schemas.ts';
import { SCALAR_BYTES, RAW_SIGNATURE_BYTES, HASH32_DIGITS_PATTERN } from '#src/signature/signature.constants.ts';

/** A `0x`-prefixed 32-byte hex string (a safeTxHash), lower-cased. */
export const hash32Schema = z
  .templateLiteral(['0x', z.string().regex(HASH32_DIGITS_PATTERN)], {
    message: `must be a 0x-prefixed ${SCALAR_BYTES}-byte hex string`,
  })
  .transform(lowerCaseHex);

/** The raw r‖s signature returned by the card, with both scalars in [1, n-1]. */
export const rawSignatureSchema = bufferOfLength(RAW_SIGNATURE_BYTES).refine(
  (signature) => isValidScalar(signature.subarray(0, SCALAR_BYTES)) && isValidScalar(signature.subarray(SCALAR_BYTES)),
  { message: 'r and s must be in [1, n-1]' },
);
