import { z } from 'zod';
import type { Locale } from '#src/shared/i18n/i18n.types.ts';
import { LOCALES } from '#src/shared/i18n/i18n.constants.ts';

/**
 * The language of the configuration file, whatever else the file holds. It lives apart from `configFileSchema`, whose
 * error messages are already in one language.
 */
export const languageFileSchema: z.ZodType<Locale | undefined, unknown> = z
  .object({ language: z.enum(LOCALES).optional() })
  .transform(({ language }) => language);
