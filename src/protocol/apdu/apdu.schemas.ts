import { z } from 'zod';
import { BYTE_MAX } from '#src/shared/encoding/encoding.constants.ts';
import { bufferSchema } from '#src/shared/encoding/buffer.schemas.ts';
import {
  STATUS_WORD_LENGTH,
  MAX_SHORT_COMMAND_DATA_LENGTH,
  MAX_SHORT_RESPONSE_DATA_LENGTH,
} from '#src/protocol/apdu/apdu.constants.ts';

/** A single unsigned byte (0–255). */
export const byteSchema = z.int().min(0).max(BYTE_MAX);

/** A short-form command APDU about to be sent to the card. */
export const apduCommandSchema = z.object({
  ins: byteSchema,
  params: z.tuple([byteSchema, byteSchema]),
  data: bufferSchema.refine((data) => data.length <= MAX_SHORT_COMMAND_DATA_LENGTH, {
    message: `command data must be at most ${MAX_SHORT_COMMAND_DATA_LENGTH} bytes`,
  }),
  description: z.string().min(1),
  expectResponse: z.boolean().optional(),
  sensitive: z.boolean().optional(),
});

/** A raw response from the card: up to 256 data bytes followed by SW1 SW2. */
export const rawApduResponseSchema = bufferSchema.refine(
  (raw) => raw.length >= STATUS_WORD_LENGTH && raw.length <= MAX_SHORT_RESPONSE_DATA_LENGTH + STATUS_WORD_LENGTH,
  { message: `response must be ${STATUS_WORD_LENGTH}–${MAX_SHORT_RESPONSE_DATA_LENGTH + STATUS_WORD_LENGTH} bytes` },
);
