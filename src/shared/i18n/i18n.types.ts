import type { LOCALES } from '#src/shared/i18n/i18n.constants.ts';

/** A locale the tool supports: one of `LOCALES`. */
export type Locale = (typeof LOCALES)[number];

/** The environment variables a locale is read from: the process environment, or a fake one in tests. */
export type LocaleEnvironment = Readonly<Record<string, string | undefined>>;

/**
 * The text of one module in every locale. English, the reference, sets the shape `T`, and every other locale must match
 * it. Adding a locale to {@link Locale} makes every catalog name it. So a missing locale or a missing text fails the type
 * check instead of showing up at run time.
 */
export type Catalog<T> = { readonly en: T } & Readonly<Record<Exclude<Locale, 'en'>, NoInfer<T>>>;
