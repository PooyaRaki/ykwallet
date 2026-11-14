import type { Hex } from 'viem';
import { parseWith } from '../utils/validation.ts';
import { pinSchema } from '../openpgp/openpgp.schemas.ts';
import { hash32Schema } from '../signature/signature.schemas.ts';

/**
 * Reads the safeTxHash from the command-line arguments.
 *
 * @param argv - Full `process.argv`.
 * @returns The hash, or `undefined` if it is missing or malformed.
 */
export function parseSafeTxHashArgument(argv: readonly string[]): Hex | undefined {
  const [, , hashArgument] = argv;
  const result = hash32Schema.safeParse(hashArgument);
  return result.success ? result.data : undefined;
}

/**
 * Validates the PIN typed by the user.
 *
 * @param pin - Raw PIN input.
 * @returns The validated PIN.
 * @throws If the PIN length is outside what OpenPGP cards accept.
 */
export function parsePin(pin: string): string {
  return parseWith(pinSchema, pin, 'PIN');
}
