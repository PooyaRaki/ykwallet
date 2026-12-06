import { z, type ZodType } from 'zod';
import { ENCODING_MESSAGES } from '#src/shared/encoding/encoding.messages.ts';

/** Any Node `Buffer`. */
export const bufferSchema = z.instanceof(Buffer, { message: ENCODING_MESSAGES.notBuffer });

/**
 * Builds a schema for a buffer of exactly `length` bytes.
 *
 * @param {number} length - The required length in bytes.
 *
 * @returns {ZodType<Buffer>} A schema that accepts only buffers of that length.
 */
export function bufferOfLength(length: number): ZodType<Buffer> {
  return bufferSchema.refine((buffer) => buffer.length === length, { message: ENCODING_MESSAGES.wrongLength(length) });
}
