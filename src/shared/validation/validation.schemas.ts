import { z } from 'zod';
import { isAddress, getAddress, type Address } from 'viem';
import { VALIDATION_MESSAGES } from '#src/shared/validation/validation.messages.ts';

/** An Ethereum address, all lower case or with a valid EIP-55 checksum; transformed to its checksummed form. */
export const addressSchema = z
  .string()
  .refine((value) => isAddress(value, { strict: true }), {
    message: VALIDATION_MESSAGES.invalidAddress,
  })
  .transform((value): Address => getAddress(value));
