import { type ZodType, prettifyError } from 'zod';
import { VALIDATION_MESSAGES } from '#src/shared/validation/validation.messages.ts';

/**
 * Validates a value against a schema, throwing a readable error on failure.
 * Error messages never include the offending value, so secrets such as the PIN are not leaked.
 *
 * @param {ZodType<T>} schema - The schema to check against.
 * @param {unknown} value - The untrusted value.
 * @param {string} context - What is being validated, used as the error prefix (e.g. `card response`).
 *
 * @returns {T} The parsed (and possibly transformed) value.
 * @throws {Error} If validation fails.
 */
export function parseWith<T>(schema: ZodType<T>, value: unknown, context: string): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new Error(VALIDATION_MESSAGES.invalid(context, prettifyError(result.error)));
  }
  return result.data;
}
