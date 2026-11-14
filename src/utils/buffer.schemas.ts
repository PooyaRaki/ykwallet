import { z, type ZodType } from 'zod';

/** Any Node/Bun `Buffer`. */
export const bufferSchema = z.instanceof(Buffer, { message: 'must be a Buffer' });

/**
 * Builds a schema for a buffer of exactly `length` bytes.
 *
 * @param length - Required byte length.
 * @returns The schema.
 */
export function bufferOfLength(length: number): ZodType<Buffer> {
  return bufferSchema.refine((buffer) => buffer.length === length, { message: `must be exactly ${length} bytes` });
}
