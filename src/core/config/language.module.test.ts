import { join } from 'node:path';
import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { LOCALES } from '#src/shared/i18n/i18n.constants.ts';
import { createLanguageModule } from '#src/core/config/language.module.ts';
import { fakeSerial, fakeServiceUrl, fakeUnsupportedLanguage } from '#src/testing/faker.ts';
import { fakeConfig, fakeConfigFiles, fakeEncryptedConfig } from '#src/testing/fake-config.ts';

describe('createLanguageModule', () => {
  it.each(LOCALES)('reads the language %s, whatever else the file holds', async (language) => {
    const { sources } = fakeConfig({ config: { language, queueService: fakeServiceUrl(), mode: faker.lorem.word() } });
    expect(await createLanguageModule(sources).load()).toBe(language);
  });

  it.each(LOCALES)('reads the language %s of an encrypted file, without its card', async (language) => {
    const { sources } = await fakeEncryptedConfig(fakeSerial(), { config: { language } });
    expect(await createLanguageModule(sources).load()).toBe(language);
  });

  it('looks in $XDG_CONFIG_HOME', async () => {
    const language = faker.helpers.arrayElement(LOCALES);
    const configHome = faker.system.directoryPath();
    const path = join(configHome, 'ykwallet', 'config.json');
    const files = fakeConfigFiles(new Map([[path, JSON.stringify({ language })]]));
    const { sources } = fakeConfig({ environment: { XDG_CONFIG_HOME: configHome } });
    expect(await createLanguageModule({ ...sources, files }).load()).toBe(language);
  });

  it.each([
    ['there is no file', undefined],
    ['the file sets no language', {}],
    ['the language is not supported', { language: fakeUnsupportedLanguage() }],
    ['the file is not JSON', `{${faker.lorem.word()}`],
    ['the file is no object', 'null'],
  ])('gives none when %s', async (_name, config) => {
    const { sources } = fakeConfig(config === undefined ? {} : { config });
    expect(await createLanguageModule(sources).load()).toBeUndefined();
  });
});
