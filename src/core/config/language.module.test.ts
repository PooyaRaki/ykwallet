import { join } from 'node:path';
import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { fakeConfig } from '#src/testing/fake-config.ts';
import type { Locale } from '#src/shared/i18n/i18n.types.ts';
import { LOCALES } from '#src/shared/i18n/i18n.constants.ts';
import { fakeUnsupportedLanguage } from '#src/testing/faker.ts';
import { createLanguageModule } from '#src/core/config/language.module.ts';

/**
 * Loads the language of a run with the given `language.json`.
 *
 * @param {string | undefined} text - The file's text; no file when `undefined`.
 *
 * @returns {Promise<Locale | undefined>} The language.
 */
async function loadLanguage(text: string | undefined): Promise<Locale | undefined> {
  const files = fakeConfig();
  if (text !== undefined) {
    files.setText(join(files.sources.homeDirectory, '.config', 'ykwallet', 'language.json'), text);
  }
  return await createLanguageModule(files.sources).load();
}

describe('createLanguageModule', () => {
  it.each(LOCALES)('reads the language %s', async (language) => {
    expect(await loadLanguage(JSON.stringify({ language }))).toBe(language);
  });

  it('looks in $XDG_CONFIG_HOME', async () => {
    const language = faker.helpers.arrayElement(LOCALES);
    const configHome = faker.system.directoryPath();
    const files = fakeConfig({ environment: { XDG_CONFIG_HOME: configHome } });
    files.setText(join(configHome, 'ykwallet', 'language.json'), JSON.stringify({ language }));
    expect(await createLanguageModule(files.sources).load()).toBe(language);
  });

  it('ignores a language in a configuration file', async () => {
    const files = fakeConfig({ text: JSON.stringify({ language: faker.helpers.arrayElement(LOCALES) }) });
    expect(await createLanguageModule(files.sources).load()).toBeUndefined();
  });

  it.each([
    ['there is no file', undefined],
    ['the file sets no language', '{}'],
    ['the language is not supported', JSON.stringify({ language: fakeUnsupportedLanguage() })],
    ['the file is not JSON', `{${faker.lorem.word()}`],
    ['the file is no object', 'null'],
  ])('gives none when %s', async (_name, text) => {
    expect(await loadLanguage(text)).toBeUndefined();
  });
});
