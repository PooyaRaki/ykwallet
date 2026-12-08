import { z } from 'zod';
import type { PcscRequest, PcscWorkerMessage } from '#src/core/pcsc/pcsc.types.ts';
import { MAX_APDU_BYTES, MAX_READER_STATE } from '#src/core/pcsc/pcsc.constants.ts';

/** A request id: a positive integer. */
const idSchema = z.number().int().positive();

/** A count or flag field: a non-negative integer. */
const unsignedSchema = z.number().int().nonnegative();

/** APDU bytes in a transferred `ArrayBuffer`, at most {@link MAX_APDU_BYTES} long. */
const apduSchema = z.instanceof(ArrayBuffer).refine((bytes) => bytes.byteLength <= MAX_APDU_BYTES);

/** The data the main thread hands the PC/SC worker: the wake flag it notifies with every request. */
export const pcscWorkerDataSchema = z.object({ wake: z.instanceof(Int32Array) });

/** A request from the main thread to the PC/SC worker. */
export const pcscRequestSchema: z.ZodType<PcscRequest> = z.discriminatedUnion('type', [
  z.object({ type: z.literal('connect'), id: idSchema, reader: z.string(), shareMode: unsignedSchema }),
  z.object({
    type: z.literal('transmit'),
    id: idSchema,
    reader: z.string(),
    command: apduSchema,
    responseLength: unsignedSchema,
  }),
  z.object({ type: z.literal('disconnect'), id: idSchema, reader: z.string(), disposition: unsignedSchema }),
  z.object({ type: z.literal('unwatch'), reader: z.string() }),
  z.object({ type: z.literal('shutdown') }),
]);

/** A message from the PC/SC worker to the main thread. */
export const pcscWorkerMessageSchema: z.ZodType<PcscWorkerMessage> = z.discriminatedUnion('type', [
  z.object({ type: z.literal('reader'), name: z.string() }),
  z.object({ type: z.literal('status'), reader: z.string(), state: unsignedSchema.max(MAX_READER_STATE) }),
  z.object({ type: z.literal('end'), reader: z.string() }),
  z.object({ type: z.literal('error'), reader: z.string().optional(), message: z.string() }),
  z.object({ type: z.literal('connected'), id: idSchema, protocol: unsignedSchema }),
  z.object({ type: z.literal('transmitted'), id: idSchema, response: apduSchema }),
  z.object({ type: z.literal('disconnected'), id: idSchema }),
  z.object({ type: z.literal('failed'), id: idSchema, message: z.string() }),
]);
