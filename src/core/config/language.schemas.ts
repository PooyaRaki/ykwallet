import { z } from 'zod';
import type { Locale } from '#src/shared/i18n/i18n.types.ts';
import { LOCALES } from '#src/shared/i18n/i18n.constants.ts';

/** A supported language, or none. */
const languageField = z.enum(LOCALES).optional();

/**
 * The language of the configuration file, whatever else the file holds: next to the settings in a plain file, in the
 * readable part of an encrypted one. It lives apart from `configFileSchema`, whose error messages are already in one
 * language.
 */
export const languageFileSchema: z.ZodType<Locale | undefined, unknown> = z
  .object({ language: languageField, encrypted: z.object({ language: languageField }).optional() })
  .transform(({ language, encrypted }) => encrypted?.language ?? language);
