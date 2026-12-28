import { z } from 'zod';
import { type Hex, maxUint256 } from 'viem';
import { lowerCaseHex } from '#src/shared/encoding/hex.ts';
import { hash32Schema } from '#src/core/crypto/crypto.schemas.ts';
import { SAFE_TX_MESSAGES } from '#src/modules/safe/tx/tx.messages.ts';
import { addressSchema } from '#src/shared/validation/validation.schemas.ts';
import type { SafeVersion, SafeTransaction, HashedTransaction } from '#src/modules/safe/tx/tx.types.ts';
import {
  OPERATION,
  DECIMAL_PATTERN,
  MAX_UINT256_DIGITS,
  SUPPORTED_SAFE_VERSIONS,
  HEX_BYTES_DIGITS_PATTERN,
} from '#src/modules/safe/tx/tx.constants.ts';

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

/** A Safe version this tool can hash for. */
export const supportedVersionSchema: z.ZodType<SafeVersion, string> = z.enum(SUPPORTED_SAFE_VERSIONS, {
  message: SAFE_TX_MESSAGES.safeVersionRange,
});

const hashedTransactionObject = z.strictObject({
  safeAddress: addressSchema,
  chainId: z.number().int().positive(),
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

/** Every field the safeTxHash covers, the Safe and the chain included, but not the Safe's version. Unknown keys fail. */
export const hashedTransactionSchema: z.ZodType<HashedTransaction> = hashedTransactionObject;

/** A Safe transaction: every field the safeTxHash covers, plus the Safe's version. Unknown keys fail. */
export const safeTransactionSchema: z.ZodType<SafeTransaction> = hashedTransactionObject.extend({
  safeVersion: supportedVersionSchema,
});
