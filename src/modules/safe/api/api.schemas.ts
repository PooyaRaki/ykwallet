import { z } from 'zod';
import { lowerCaseHex } from '#src/shared/encoding/hex.ts';
import { type Hex, zeroAddress, type Address } from 'viem';
import { chainIdSchema } from '#src/core/config/config.schemas.ts';
import type { SafeVersion } from '#src/modules/safe/tx/tx.types.ts';
import { SAFE_API_MESSAGES } from '#src/modules/safe/api/api.messages.ts';
import { supportedVersionSchema } from '#src/modules/safe/tx/tx.schemas.ts';
import type { ServiceTransaction } from '#src/modules/safe/api/api.types.ts';
import { addressSchema } from '#src/shared/validation/validation.schemas.ts';
import {
  L2_VERSION_SUFFIX,
  MAX_CONFIRMATIONS,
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

/**
 * A multisig transaction from the Queue Service: the fields this tool uses; the others are ignored. The chain id comes
 * as decimal text, `to` is `null` for the zero address, and an executed transaction is one with a `txHash`. Nothing about the
 * `confirmations` is checked, not even that they are there: fetching does not need them.
 */
export const serviceTransactionSchema: z.ZodType<ServiceTransaction, unknown> = z
  .object({
    chainId: chainIdSchema,
    safe: addressSchema,
    to: addressSchema.nullable(),
    value: z.string(),
    data: z.string().nullable(),
    operation: z.number(),
    safeTxGas: z.string(),
    baseGas: z.string(),
    gasPrice: z.string(),
    gasToken: addressSchema.nullable(),
    refundReceiver: addressSchema.nullable(),
    nonce: z.string(),
    txHash: z.string().nullable(),
    confirmations: z.unknown().optional(),
  })
  .transform(({ to, txHash, confirmations, ...transaction }) => ({
    ...transaction,
    confirmations,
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

/** A confirmation with a signature like the ones `ykwallet safe sign` prints. */
const heldSignatureSchema: z.ZodType<{ readonly signature: Hex }, unknown> = z.object({ signature: signatureSchema });

/**
 * A multisig transaction from the Queue Service, transformed to the signatures it holds. Every confirmation of another
 * kind (a contract's, an on-chain approval) is left out. Whose the signatures are is not checked.
 */
export const heldSignaturesSchema: z.ZodType<readonly Hex[], unknown> = z
  .object({ confirmations: z.array(z.unknown()).max(MAX_CONFIRMATIONS) })
  .transform(({ confirmations }) =>
    confirmations.flatMap((confirmation): readonly Hex[] => {
      const result = heldSignatureSchema.safeParse(confirmation);
      return result.success ? [result.data.signature] : [];
    }),
  );

/** The Queue Service's answer to new signatures: the confirmations it added, transformed to their owners. */
export const confirmationsSchema: z.ZodType<readonly Address[], unknown> = z
  .array(z.object({ owner: addressSchema }))
  .min(1)
  .transform((confirmations) => confirmations.map((confirmation) => confirmation.owner));
