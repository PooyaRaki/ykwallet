import { z } from 'zod';
import type { Release } from '#src/modules/update/update.types.ts';
import { optionsSchema } from '#src/core/router/options-schema.ts';
import { UPDATE_MESSAGES } from '#src/modules/update/update.messages.ts';
import { minimumNodeSchema } from '#src/shared/version/node-engine.schemas.ts';
import { RELEASE_PATTERN, VERSION_PATTERN } from '#src/shared/version/version.constants.ts';
import { UPDATE_PATH, UPDATE_OPTIONS, PLACEHOLDER_VERSION } from '#src/modules/update/update.constants.ts';

/** Reads when a version was published: an ISO 8601 time, as milliseconds since the Unix epoch. */
const publishedAtSchema: z.ZodType<number, unknown> = z.iso.datetime().transform((text) => Date.parse(text));

/** What the npm registry says about the package; only the entries of the latest version are read further. */
const packageSchema = z.object({
  'dist-tags': z.object({ latest: z.string().regex(RELEASE_PATTERN) }),
  time: z.record(z.string(), z.unknown()),
  versions: z.record(z.string(), z.unknown()),
});

/** Matches the npm registry's description of the package while only the placeholder is published. */
export const placeholderSchema: z.ZodType<unknown> = z.object({
  'dist-tags': z.object({ latest: z.literal(PLACEHOLDER_VERSION) }),
});

/** Reads the release tagged `latest` from the npm registry's description of the package. */
export const latestReleaseSchema: z.ZodType<Release, unknown> = packageSchema
  .transform(({ 'dist-tags': { latest }, time, versions }) => ({
    version: latest,
    publishedAt: time[latest],
    minimumNode: versions[latest],
  }))
  .pipe(z.object({ version: z.string(), publishedAt: publishedAtSchema, minimumNode: minimumNodeSchema }));

/** Reads the version of a copy of this package from its parsed `package.json`. */
export const installedVersionSchema: z.ZodType<string, unknown> = z
  .object({ version: z.string().regex(VERSION_PATTERN) })
  .transform((packageJson) => packageJson.version);

/** The arguments of `ykwallet update`: none. */
export const updateArgumentsSchema: z.ZodType<unknown> = z.object({
  options: optionsSchema(UPDATE_PATH, UPDATE_OPTIONS),
  positionals: z.array(z.string()).max(0, { message: UPDATE_MESSAGES.noArguments(UPDATE_MESSAGES.usage) }),
});
