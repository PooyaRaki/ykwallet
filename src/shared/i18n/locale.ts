import type { Locale } from '#src/shared/i18n/i18n.types.ts';
import { LOCALES, DEFAULT_LOCALE, LOCALE_SEPARATOR } from '#src/shared/i18n/i18n.constants.ts';

/**
 * Checks whether a value is a locale the tool supports. A plain check, not a zod schema: every start needs it.
 *
 * @param {unknown} value - Any value, untrusted.
 *
 * @returns {boolean} `true` for one of `LOCALES`, written exactly so.
 */
export function isLocale(value: unknown): value is Locale {
  const supported: readonly unknown[] = LOCALES;
  return supported.includes(value);
}

/**
 * Reads the locale of a POSIX locale name from the environment (`de_DE.UTF-8`, `C`, ...) by its language part. A strange
 * `LANG` never stops the tool.
 *
 * @param {string | undefined} name - The name as set, or `undefined` when none is.
 *
 * @returns {Locale} The locale, or the default one for anything else, a missing name included.
 */
export function parseLocale(name: string | undefined): Locale {
  const language = name?.split(LOCALE_SEPARATOR)[0]?.toLowerCase();
  return isLocale(language) ? language : DEFAULT_LOCALE;
}
