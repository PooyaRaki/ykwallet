import { z } from 'zod';
import { maxUint256 } from 'viem';
import { lowerCaseHex } from '#src/shared/encoding/hex.ts';
import { SAFE_MESSAGES } from '#src/features/sign/safe/safe.messages.ts';
import { addressSchema } from '#src/shared/validation/address.schemas.ts';
import { hash32Schema } from '#src/protocol/signature/signature.schemas.ts';
import type { SafeTransaction } from '#src/features/sign/safe/safe.types.ts';
import {
  OPERATION,
  DECIMAL_PATTERN,
  MAX_UINT256_DIGITS,
  SUPPORTED_SAFE_VERSIONS,
  HEX_BYTES_DIGITS_PATTERN,
} from '#src/features/sign/safe/safe.constants.ts';

/** A uint256 as a decimal string (no sign, exponent or leading zero), transformed to a bigint. */
const decimalUint256Schema = z
  .string()
  .max(MAX_UINT256_DIGITS, { message: SAFE_MESSAGES.uint256Range })
  .regex(DECIMAL_PATTERN, { message: SAFE_MESSAGES.uint256Format })
  .transform(BigInt)
  .pipe(z.bigint().max(maxUint256, { message: SAFE_MESSAGES.uint256Range }));

/** `0x`-prefixed hex bytes (possibly empty), lower-cased. */
const hexDataSchema = z
  .templateLiteral(['0x', z.string().regex(HEX_BYTES_DIGITS_PATTERN)], { message: SAFE_MESSAGES.hexData })
  .transform(lowerCaseHex);

/** A Safe transaction: every field the safeTxHash covers, plus the Safe, chain and version. Unknown keys fail. */
export const safeTransactionSchema: z.ZodType<SafeTransaction> = z.strictObject({
  safeAddress: addressSchema,
  chainId: z.number().int().positive(),
  safeVersion: z.enum(SUPPORTED_SAFE_VERSIONS, {
    message: SAFE_MESSAGES.safeVersionRange,
  }),
  to: addressSchema,
  value: decimalUint256Schema,
  data: hexDataSchema,
  operation: z.union([z.literal(OPERATION.CALL), z.literal(OPERATION.DELEGATECALL)], {
    message: SAFE_MESSAGES.operationRange,
  }),
  safeTxGas: decimalUint256Schema,
  baseGas: decimalUint256Schema,
  gasPrice: decimalUint256Schema,
  gasToken: addressSchema,
  refundReceiver: addressSchema,
  nonce: decimalUint256Schema,
  safeTxHash: hash32Schema.optional(),
});
