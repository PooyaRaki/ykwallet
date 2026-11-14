import { z } from 'zod';
import { KEY_CHOICE_PATTERN } from './cli.constants.ts';
import { addressSchema } from '../utils/address.schemas.ts';

/** The `--signer` address, all lower case or with a valid EIP-55 checksum; transformed to its checksummed form. */
export const signerAddressSchema = addressSchema;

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
