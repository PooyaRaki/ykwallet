import { z } from 'zod';
import type { Locale } from '#src/shared/i18n/i18n.types.ts';
import { LOCALES } from '#src/shared/i18n/i18n.constants.ts';

/**
 * The language file: a supported language, or none. It lives apart from the configuration's schemas, whose error
 * messages are already in one language.
 */
export const languageFileSchema: z.ZodType<Locale | undefined, unknown> = z
  .object({ language: z.enum(LOCALES).optional() })
  .transform(({ language }) => language);
