import { z } from 'zod';
import { lowerCaseHex } from '#src/shared/encoding/hex.ts';
import { type Hex, zeroAddress, type Address } from 'viem';
import { chainIdSchema } from '#src/core/config/config.schemas.ts';
import type { SafeVersion } from '#src/modules/safe/tx/tx.types.ts';
import { SAFE_API_MESSAGES } from '#src/modules/safe/api/api.messages.ts';
import { supportedVersionSchema } from '#src/modules/safe/tx/tx.schemas.ts';
import { addressSchema } from '#src/shared/validation/validation.schemas.ts';
import type { QueuedTransaction, ServiceTransaction } from '#src/modules/safe/api/api.types.ts';
import {
  L2_VERSION_SUFFIX,
  SERVICE_VERSION_PATTERN,
  SIGNATURE_DIGITS_PATTERN,
} from '#src/modules/safe/api/api.constants.ts';

/**
 * The message in a service's error answer: the Queue Service's `detail` (text, or a list of field errors) or the
 * Transaction Service's `message`.
 */
export const errorDetailSchema: z.ZodType<string, unknown> = z.union([
  z
    .object({ detail: z.union([z.string(), z.array(z.object({ msg: z.string() }))]) })
    .transform(({ detail }) => (typeof detail === 'string' ? detail : detail.map((error) => error.msg).join('; '))),
  z.object({ message: z.string() }).transform(({ message }) => message),
]);

/** The fields both services send alike: the ones this tool uses. */
const sharedTransactionSchema = z.object({
  safe: addressSchema,
  value: z.string(),
  data: z.string().nullable(),
  operation: z.number(),
  safeTxGas: z.string(),
  baseGas: z.string(),
  gasPrice: z.string(),
  gasToken: addressSchema.nullable(),
  refundReceiver: addressSchema.nullable(),
  nonce: z.string(),
});

/** A multisig transaction from the Transaction Service (v2): the fields this tool uses; the others are ignored. */
export const serviceTransactionSchema: z.ZodType<ServiceTransaction, unknown> = sharedTransactionSchema.extend({
  to: addressSchema,
  isExecuted: z.boolean(),
});

/**
 * A multisig transaction from the Queue Service: the fields this tool uses; the others are ignored. The chain id comes
 * as decimal text, `to` is `null` for the zero address, and an executed transaction is one with a `txHash`.
 */
export const queuedTransactionSchema: z.ZodType<QueuedTransaction, unknown> = sharedTransactionSchema
  .extend({
    chainId: chainIdSchema,
    to: addressSchema.nullable(),
    txHash: z.string().nullable(),
  })
  .transform(({ to, txHash, ...transaction }) => ({
    ...transaction,
    to: to ?? zeroAddress,
    isExecuted: txHash !== null,
  }));

/** A Safe from the Transaction Service, transformed to its version without the `+L2` suffix; an older Safe is refused. */
export const safeVersionSchema: z.ZodType<SafeVersion, unknown> = z
  .object({
    version: z
      .string({ message: SAFE_API_MESSAGES.safeVersionFormat })
      .regex(SERVICE_VERSION_PATTERN, { message: SAFE_API_MESSAGES.safeVersionFormat }),
  })
  .transform(({ version }) => version.replace(L2_VERSION_SUFFIX, ''))
  .pipe(supportedVersionSchema);

/** An owner signature as `ykwallet safe sign` prints it: 65 bytes, `v` 27 or 28; lower-cased. */
export const signatureSchema: z.ZodType<Hex, unknown> = z
  .templateLiteral(['0x', z.string().regex(SIGNATURE_DIGITS_PATTERN)], { message: SAFE_API_MESSAGES.signatureFormat })
  .transform(lowerCaseHex);

/** The Queue Service's answer to new signatures: the confirmations it added, transformed to their owners. */
export const confirmationsSchema: z.ZodType<readonly Address[], unknown> = z
  .array(z.object({ owner: addressSchema }))
  .min(1)
  .transform((confirmations) => confirmations.map((confirmation) => confirmation.owner));
