import { type z, prettifyError } from 'zod';
import { VALIDATION_MESSAGES } from '#src/shared/validation/validation.messages.ts';

/**
 * Validates one typed value inside a command's arguments schema. On failure it adds an issue worded as `parseWith`
 * words it (`Invalid --signer: …`), never quoting the value.
 *
 * @param {z.ZodType<T>} schema - The schema of the field.
 * @param {string} value - The value as typed.
 * @param {string} label - The field's name in the error (`safeTxHash`, `--chain-id`).
 * @param {z.RefinementCtx} context - The arguments schema's context, which collects the issue.
 *
 * @returns {T | undefined} The parsed value, or `undefined` once the issue is added.
 */
export function fieldValue<T>(
  schema: z.ZodType<T>,
  value: string,
  label: string,
  context: z.RefinementCtx,
): T | undefined {
  const result = schema.safeParse(value);
  if (result.success) {
    return result.data;
  }
  context.addIssue({ code: 'custom', message: VALIDATION_MESSAGES.invalid(label, prettifyError(result.error)) });
  return undefined;
}
