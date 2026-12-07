import { z } from 'zod';
import type { Version } from '#src/shared/version/version.types.ts';
import { VERSION_PATTERN } from '#src/shared/version/version.constants.ts';

/** Reads a `major.minor.patch` version string, dropping any pre-release part. */
export const versionSchema: z.ZodType<Version, string> = z
  .string()
  .regex(VERSION_PATTERN)
  .transform((text): Version => {
    const { major, minor, patch } = VERSION_PATTERN.exec(text)?.groups ?? {};
    return { major: Number(major), minor: Number(minor), patch: Number(patch) };
  });
