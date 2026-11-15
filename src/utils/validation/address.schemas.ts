import { z } from 'zod';
import { isAddress, getAddress, type Address } from 'viem';

/** An Ethereum address, all lower case or with a valid EIP-55 checksum; transformed to its checksummed form. */
export const addressSchema = z
  .string()
  .refine((value) => isAddress(value, { strict: true }), {
    message: 'must be a 0x-prefixed 20-byte address with a valid checksum (or all lower case)',
  })
  .transform((value): Address => getAddress(value));
