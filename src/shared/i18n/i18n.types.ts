/** A language the tool has text for, as the language part of a POSIX locale (`en` of `en_US.UTF-8`). */
export type Locale = 'en' | 'de';

/** The environment variables a locale is read from: the process environment, or a fake one in tests. */
export type LocaleEnvironment = Readonly<Record<string, string | undefined>>;

/**
 * The text of one module in every locale. Adding a locale to {@link Locale} makes every catalog name it, so a missing
 * translation fails the type check instead of showing up at run time.
 */
export type Catalog<T> = Readonly<Record<Locale, T>>;
