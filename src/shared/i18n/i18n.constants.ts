import type { Locale } from '#src/shared/i18n/i18n.types.ts';

/** The locales the tool has text for; never empty, so the locale schema can list them. */
export const LOCALES: readonly [Locale, ...Locale[]] = ['en', 'de'];

/** The locale used when the environment names none, or one the tool has no text for (including `C` and `POSIX`). */
export const DEFAULT_LOCALE: Locale = 'en';

/** The variables that name the language of messages, by POSIX precedence: the first one set wins. */
export const LOCALE_VARIABLES: readonly string[] = ['LC_ALL', 'LC_MESSAGES', 'LANG'];

/** Splits a POSIX locale name into its language and the rest (`en_US.UTF-8@euro` → `en`, `US`, ...). */
export const LOCALE_SEPARATOR = /[_.@-]/u;
