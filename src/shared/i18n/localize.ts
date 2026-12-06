import process from 'node:process';
import type { Locale, Catalog, LocaleEnvironment } from '#src/shared/i18n/i18n.types.ts';
import { localeSchema } from '#src/shared/i18n/i18n.schemas.ts';
import { LOCALE_VARIABLES } from '#src/shared/i18n/i18n.constants.ts';

/**
 * Finds the locale name the messages follow: the first of `LC_ALL`, `LC_MESSAGES` and `LANG` that is set and not
 * empty, as POSIX orders them.
 *
 * @param {LocaleEnvironment} environment - The environment variables to read.
 *
 * @returns {string | undefined} The locale name as set (e.g. `en_US.UTF-8`), or `undefined` when none is set.
 */
export function pickLocaleName(environment: LocaleEnvironment): string | undefined {
  return LOCALE_VARIABLES.map((variable) => environment[variable]).find((value) => value !== undefined && value !== '');
}

/**
 * Picks the locale of the messages from the environment: {@link pickLocaleName}, validated by `localeSchema`.
 *
 * @param {LocaleEnvironment} environment - The environment variables to read.
 *
 * @returns {Locale} That language when the tool has text for it, otherwise English (also for `C` and `POSIX`).
 */
export function resolveLocale(environment: LocaleEnvironment): Locale {
  return localeSchema.parse(pickLocaleName(environment));
}

/**
 * Picks a module's text in the locale of the environment.
 *
 * @param {Catalog<T>} catalog - The module's text in every locale.
 * @param {LocaleEnvironment} [environment] - The environment variables to read; the process environment when left out.
 *
 * @returns {T} The text in the chosen locale.
 */
export function localize<T>(catalog: Catalog<T>, environment?: LocaleEnvironment): T {
  return catalog[resolveLocale(environment ?? process.env)];
}
