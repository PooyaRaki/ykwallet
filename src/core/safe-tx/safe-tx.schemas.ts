import { z } from 'zod';
import { type Hex, maxUint256 } from 'viem';
import { lowerCaseHex } from '#src/shared/encoding/hex.ts';
import { hash32Schema } from '#src/core/crypto/crypto.schemas.ts';
import { SAFE_TX_MESSAGES } from '#src/core/safe-tx/safe-tx.messages.ts';
import type { SafeTransaction } from '#src/core/safe-tx/safe-tx.types.ts';
import { addressSchema } from '#src/shared/validation/validation.schemas.ts';
import {
  OPERATION,
  DECIMAL_PATTERN,
  MAX_UINT256_DIGITS,
  SUPPORTED_SAFE_VERSIONS,
  HEX_BYTES_DIGITS_PATTERN,
} from '#src/core/safe-tx/safe-tx.constants.ts';

/** A uint256 as a decimal string (no sign, exponent or leading zero), transformed to a bigint. */
export const decimalUint256Schema: z.ZodType<bigint, string> = z
  .string()
  .max(MAX_UINT256_DIGITS, { message: SAFE_TX_MESSAGES.uint256Range })
  .regex(DECIMAL_PATTERN, { message: SAFE_TX_MESSAGES.uint256Format })
  .transform(BigInt)
  .pipe(z.bigint().max(maxUint256, { message: SAFE_TX_MESSAGES.uint256Range }));

/** `0x`-prefixed hex bytes (possibly empty), lower-cased. */
export const hexDataSchema: z.ZodType<Hex, string> = z
  .templateLiteral(['0x', z.string().regex(HEX_BYTES_DIGITS_PATTERN)], { message: SAFE_TX_MESSAGES.hexData })
  .transform(lowerCaseHex);

/** A Safe transaction: every field the safeTxHash covers, plus the Safe, chain and version. Unknown keys fail. */
export const safeTransactionSchema: z.ZodType<SafeTransaction> = z.strictObject({
  safeAddress: addressSchema,
  chainId: z.number().int().positive(),
  safeVersion: z.enum(SUPPORTED_SAFE_VERSIONS, {
    message: SAFE_TX_MESSAGES.safeVersionRange,
  }),
  to: addressSchema,
  value: decimalUint256Schema,
  data: hexDataSchema,
  operation: z.union([z.literal(OPERATION.CALL), z.literal(OPERATION.DELEGATECALL)], {
    message: SAFE_TX_MESSAGES.operationRange,
  }),
  safeTxGas: decimalUint256Schema,
  baseGas: decimalUint256Schema,
  gasPrice: decimalUint256Schema,
  gasToken: addressSchema,
  refundReceiver: addressSchema,
  nonce: decimalUint256Schema,
  safeTxHash: hash32Schema.optional(),
});
