import { type ZodType, prettifyError } from 'zod';

/**
 * Validates a value against a schema, throwing a readable error on failure.
 * Error messages never include the offending value, so secrets such as the PIN are not leaked.
 *
 * @param schema - Schema to validate against.
 * @param value - Untrusted value.
 * @param context - What is being validated, used as the error prefix (e.g. `card response`).
 * @returns The validated (and possibly transformed) value.
 * @throws If validation fails.
 */
export function parseWith<T>(schema: ZodType<T>, value: unknown, context: string): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new Error(`Invalid ${context}: ${prettifyError(result.error)}`);
  }
  return result.data;
}
