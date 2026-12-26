import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { LOCALES } from '#src/shared/i18n/i18n.constants.ts';
import { isLocale, parseLocale } from '#src/shared/i18n/locale.ts';
import { fakeLocaleName, fakeUnsupportedLanguage } from '#src/testing/faker.ts';

describe('parseLocale', () => {
  it('turns a locale name of a supported language into its locale', () => {
    expect(parseLocale(fakeLocaleName('en'))).toBe('en');
    expect(parseLocale(fakeLocaleName('EN'))).toBe('en');
    expect(parseLocale('en')).toBe('en');
    expect(parseLocale(fakeLocaleName('de'))).toBe('de');
    expect(parseLocale(fakeLocaleName('es'))).toBe('es');
    expect(parseLocale(fakeLocaleName('fr'))).toBe('fr');
  });

  it('gives the default locale for a language without text', () => {
    expect(parseLocale(fakeLocaleName(fakeUnsupportedLanguage()))).toBe('en');
  });

  it.each([undefined, '', 'C', 'POSIX', '_US.UTF-8'])('gives the default locale for %s', (value) => {
    expect(parseLocale(value)).toBe('en');
  });

  it('gives the default locale for any other text', () => {
    expect(parseLocale(faker.string.sample())).toBe('en');
  });
});

describe('isLocale', () => {
  it.each(LOCALES)('accepts %s', (locale) => {
    expect(isLocale(locale)).toBe(true);
  });

  it.each([undefined, null, 0, '', 'EN', 'en_US', fakeUnsupportedLanguage()])('refuses %j', (value) => {
    expect(isLocale(value)).toBe(false);
  });
});
