import { z } from 'zod';
import type { Locale } from '#src/shared/i18n/i18n.types.ts';
import { LOCALES, DEFAULT_LOCALE, LOCALE_SEPARATOR } from '#src/shared/i18n/i18n.constants.ts';

/**
 * A POSIX locale name from the environment (`de_DE.UTF-8`, `C`, ...), transformed to the locale of its language part.
 * Anything else, a missing name included, gives the default locale: a strange `LANG` never stops the tool.
 */
export const localeSchema: z.ZodType<Locale, unknown> = z
  .string()
  .transform((name) => name.split(LOCALE_SEPARATOR)[0]?.toLowerCase())
  .pipe(z.enum(LOCALES))
  .catch(DEFAULT_LOCALE);
