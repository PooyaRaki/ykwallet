import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { fakeLocaleName, fakeUnsupportedLanguage } from '#src/testing/faker.ts';
import { localize, resolveLocale, pickLocaleName } from '#src/shared/i18n/localize.ts';

describe('pickLocaleName', () => {
  it('takes LC_ALL over LC_MESSAGES over LANG', () => {
    const [all, messages, lang] = faker.helpers.uniqueArray(() => fakeLocaleName(fakeUnsupportedLanguage()), 3);
    expect(pickLocaleName({ LC_ALL: all, LC_MESSAGES: messages, LANG: lang })).toBe(all);
    expect(pickLocaleName({ LC_MESSAGES: messages, LANG: lang })).toBe(messages);
    expect(pickLocaleName({ LANG: lang })).toBe(lang);
  });

  it('skips a variable that is set but empty', () => {
    const lang = fakeLocaleName(fakeUnsupportedLanguage());
    expect(pickLocaleName({ LC_ALL: '', LC_MESSAGES: '', LANG: lang })).toBe(lang);
  });

  it('gives undefined when no variable is set', () => {
    expect(pickLocaleName({})).toBeUndefined();
  });
});

describe('resolveLocale', () => {
  it('picks English from an English locale name, whatever its region, codeset and modifier', () => {
    expect(resolveLocale({ LANG: fakeLocaleName('en') })).toBe('en');
    expect(resolveLocale({ LC_ALL: fakeLocaleName('EN') })).toBe('en');
  });

  it.each(['C', 'POSIX', 'C.UTF-8'])('falls back to English for %s', (name) => {
    expect(resolveLocale({ LANG: name })).toBe('en');
  });

  it('falls back to English for a language without text, or for no locale at all', () => {
    expect(resolveLocale({ LC_ALL: fakeLocaleName(fakeUnsupportedLanguage()) })).toBe('en');
    expect(resolveLocale({})).toBe('en');
  });
});

describe('localize', () => {
  it('gives the text of the locale the environment names', () => {
    const text = faker.lorem.sentence();
    expect(localize({ en: text }, { LANG: fakeLocaleName('en') })).toBe(text);
  });

  it('reads the process environment when none is given', () => {
    const text = faker.lorem.sentence();
    expect(localize({ en: text })).toBe(text);
  });
});
