import type { Locale } from '#src/shared/i18n/i18n.types.ts';

/**
 * Every locale the tool supports, by the language part of a POSIX locale (`en` of `en_US.UTF-8`). This is the one list
 * to change: the type check and `src/translations.test.ts` then ask every module for its text in each of them.
 */
export const LOCALES = ['en', 'de', 'es', 'fr'] as const;

/** The locale used when the environment names none, or one the tool has no text for (including `C` and `POSIX`). */
export const DEFAULT_LOCALE: Locale = 'en';

/** The tool's own language variable. `src/main.ts` fills it from the configuration file when it is not set. */
export const LANGUAGE_VARIABLE = 'YKWALLET_LANGUAGE';

/** The variables that name the language of messages: the tool's own, then POSIX precedence. The first one set wins. */
export const LOCALE_VARIABLES: readonly string[] = [LANGUAGE_VARIABLE, 'LC_ALL', 'LC_MESSAGES', 'LANG'];

/** Splits a POSIX locale name into its language and the rest (`en_US.UTF-8@euro` → `en`, `US`, ...). */
export const LOCALE_SEPARATOR = /[_.@-]/u;
