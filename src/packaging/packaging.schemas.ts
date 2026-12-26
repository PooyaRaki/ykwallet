import { z } from 'zod';

/** The fields the build reads from the `package.json` of a bundled package. */
export const bundledManifestSchema = z.object({ name: z.string(), version: z.string(), license: z.string() });
