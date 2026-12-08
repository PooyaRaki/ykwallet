import { z } from 'zod';
import { lowerCaseHex } from '#src/shared/encoding/hex.ts';
import { isValidScalar } from '#src/core/crypto/signature.ts';
import { CRYPTO_MESSAGES } from '#src/core/crypto/crypto.messages.ts';
import { bufferOfLength } from '#src/shared/encoding/encoding.schemas.ts';
import { SCALAR_BYTES, RAW_SIGNATURE_BYTES, HASH32_DIGITS_PATTERN } from '#src/core/crypto/crypto.constants.ts';

/** A `0x`-prefixed 32-byte hex string (a safeTxHash), lower-cased. */
export const hash32Schema = z
  .templateLiteral(['0x', z.string().regex(HASH32_DIGITS_PATTERN)], {
    message: CRYPTO_MESSAGES.hashFormat,
  })
  .transform(lowerCaseHex);

/** The raw r‖s signature returned by the card, with both scalars in [1, n-1]. */
export const rawSignatureSchema = bufferOfLength(RAW_SIGNATURE_BYTES).refine(
  (signature) => isValidScalar(signature.subarray(0, SCALAR_BYTES)) && isValidScalar(signature.subarray(SCALAR_BYTES)),
  { message: CRYPTO_MESSAGES.scalarRange },
);
