import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { localeSchema } from '#src/shared/i18n/i18n.schemas.ts';
import { fakeLocaleName, fakeUnsupportedLanguage } from '#src/testing/faker.ts';

describe('localeSchema', () => {
  it('turns a locale name of a supported language into its locale', () => {
    expect(localeSchema.parse(fakeLocaleName('en'))).toBe('en');
    expect(localeSchema.parse(fakeLocaleName('EN'))).toBe('en');
    expect(localeSchema.parse('en')).toBe('en');
    expect(localeSchema.parse(fakeLocaleName('de'))).toBe('de');
    expect(localeSchema.parse(fakeLocaleName('es'))).toBe('es');
    expect(localeSchema.parse(fakeLocaleName('fr'))).toBe('fr');
  });

  it('gives the default locale for a language without text', () => {
    expect(localeSchema.parse(fakeLocaleName(fakeUnsupportedLanguage()))).toBe('en');
  });

  it.each([undefined, '', 'C', 'POSIX', '_US.UTF-8', 0, null])('gives the default locale for %s', (value) => {
    expect(localeSchema.parse(value)).toBe('en');
  });

  it('gives the default locale for any other text', () => {
    expect(localeSchema.parse(faker.string.sample())).toBe('en');
  });
});
