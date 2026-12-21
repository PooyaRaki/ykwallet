import { z } from 'zod';
import type { Version } from '#src/shared/version/version.types.ts';
import { versionSchema } from '#src/shared/version/version.schemas.ts';
import { NODE_ENGINE_PREFIX } from '#src/shared/version/node-engine.constants.ts';

/** Reads the oldest supported Node.js from the `engines.node` of a parsed `package.json`, written `>=major.minor.patch`. */
export const minimumNodeSchema: z.ZodType<Version, unknown> = z
  .object({
    engines: z.object({
      node: z
        .string()
        .startsWith(NODE_ENGINE_PREFIX)
        .transform((range) => range.slice(NODE_ENGINE_PREFIX.length))
        .pipe(versionSchema),
    }),
  })
  .transform((packageJson) => packageJson.engines.node);
