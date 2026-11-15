import { z, type ZodType } from 'zod';

/** Any Node/Bun `Buffer`. */
export const bufferSchema = z.instanceof(Buffer, { message: 'must be a Buffer' });

/**
 * Builds a schema for a buffer of exactly `length` bytes.
 *
 * @param {number} length - The required length in bytes.
 *
 * @returns {ZodType<Buffer>} A schema that accepts only buffers of that length.
 */
export function bufferOfLength(length: number): ZodType<Buffer> {
  return bufferSchema.refine((buffer) => buffer.length === length, { message: `must be exactly ${length} bytes` });
}
