import { z } from 'zod';
import { type Address, getAddress, isAddress } from 'viem';
import { KEY_CHOICE_PATTERN } from './cli.constants.ts';

/** An Ethereum address, all lower case or with a valid EIP-55 checksum; transformed to its checksummed form. */
export const signerAddressSchema = z
  .string()
  .refine((value) => isAddress(value, { strict: true }), {
    message: 'must be a 0x-prefixed 20-byte address with a valid checksum (or all lower case)',
  })
  .transform((value): Address => getAddress(value));

/**
 * Builds the schema for a key number typed by the user.
 *
 * @param count - Number of keys offered.
 * @returns A schema accepting `1` to `count` (decimal digits only), transformed to the zero-based index.
 */
export function keyChoiceSchema(count: number): z.ZodType<number, string> {
  return z
    .string()
    .regex(KEY_CHOICE_PATTERN, { message: `must be a number from 1 to ${count}` })
    .transform(Number)
    .pipe(z.number().max(count, { message: `must be a number from 1 to ${count}` }))
    .transform((choice) => choice - 1);
}
