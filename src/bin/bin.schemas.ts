import { z } from 'zod';
import { SEMVER_PATTERN } from '#src/bin/bin.constants.ts';

/** Reads the `version` of a parsed `package.json`, which must be a semantic version. */
export const packageVersionSchema: z.ZodType<string, unknown> = z
  .object({ version: z.string().regex(SEMVER_PATTERN) })
  .transform((packageJson) => packageJson.version);
