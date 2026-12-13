import type { z } from 'zod';

/**
 * Validates typed input with a command's schema, turning a failure into one error a person can read: the message of
 * the first problem found.
 *
 * @param {z.ZodType<T>} schema - The schema; each issue carries its own message from a messages file.
 * @param {unknown} input - What was typed, as read; the schema checks its shape.
 *
 * @returns {T} The validated (and possibly transformed) value.
 * @throws {Error} With the first issue's message, if validation fails.
 */
export function parseArguments<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    const [issue] = result.error.issues;
    throw new Error(issue?.message ?? result.error.message);
  }
  return result.data;
}
