import { z } from 'zod';

/** The data the main thread hands the PC/SC worker: the wake flag it notifies with every request. */
export const pcscWorkerDataSchema = z.object({ wake: z.instanceof(Int32Array) });
