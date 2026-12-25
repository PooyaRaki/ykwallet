import { faker } from '@faker-js/faker';
import { fakeApiKey } from '#src/testing/faker.ts';
import { expect, describe, test as it } from 'vitest';
import { fakeConfig } from '#src/testing/fake-config.ts';
import { LOCALES } from '#src/shared/i18n/i18n.constants.ts';
import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import { DEFAULT_SETTINGS } from '#src/core/config/config.constants.ts';
import { configRun, encryptedRun, fakeConfigSettings } from '#src/testing/config-run.ts';

describe('the API key in an encrypted file', () => {
  it('is stored and read back', async () => {
    const { files, store } = encryptedRun();
    const apiKey = fakeApiKey();
    await configRun(files, store).setApiKey(apiKey);
    expect((await configRun(files, store).load()).apiKey).toBe(apiKey);
    expect(files.text()).not.toContain(apiKey);
  });

  it('loses to YKWALLET_API_KEY', async () => {
    const environmentKey = fakeApiKey();
    const { files, store } = encryptedRun({ YKWALLET_API_KEY: environmentKey });
    await configRun(files, store).setApiKey(fakeApiKey());
    expect((await configRun(files, store).load()).apiKey).toBe(environmentKey);
  });

  it('survives a settings change', async () => {
    const { files, store } = encryptedRun();
    const apiKey = fakeApiKey();
    await configRun(files, store).setApiKey(apiKey);
    await configRun(files, store).update((settings) => ({ ...settings, mode: 'offline' }));
    expect((await configRun(files, store).load()).apiKey).toBe(apiKey);
  });

  it('creates the configuration when there is none', async () => {
    const files = fakeConfig();
    const apiKey = fakeApiKey();
    await configRun(files, files.store).setApiKey(apiKey);
    expect(files.settings()).toStrictEqual({
      mode: 'offline',
      txServices: {},
      bitcoin: DEFAULT_SETTINGS.bitcoin,
      apiKey,
    });
  });

  it('is refused in the plain file that config encrypt takes', async () => {
    const files = fakeConfig({ text: JSON.stringify({ apiKey: fakeApiKey() }) });
    await expect(configRun(files, files.store).encrypt()).rejects.toThrow(CONFIG_MESSAGES.apiKeyInFile);
  });
});

describe('config.decrypt', () => {
  it('writes the settings back as plain JSON and clears the card', async () => {
    const { files, store, settings } = encryptedRun();
    expect(await configRun(files, store).decrypt()).toStrictEqual({ droppedApiKey: false });
    expect(JSON.parse(files.text() ?? '')).toStrictEqual(settings);
    expect(store.held()).toHaveLength(0);
  });

  it('drops a stored API key and says so', async () => {
    const { files, store } = encryptedRun();
    const apiKey = fakeApiKey();
    await configRun(files, store).setApiKey(apiKey);
    expect(await configRun(files, store).decrypt()).toStrictEqual({ droppedApiKey: true });
    expect(files.text()).not.toContain(apiKey);
  });

  it.each([
    ['a plain file', JSON.stringify(fakeConfigSettings())],
    ['no file', undefined],
  ])('refuses %s', async (_name, text) => {
    const files = fakeConfig(text === undefined ? {} : { text });
    await expect(configRun(files, files.store).decrypt()).rejects.toThrow(CONFIG_MESSAGES.configNotEncrypted);
  });

  it('leaves the encrypted file and the card as they were when the file cannot be replaced', async () => {
    const { files, store, settings } = encryptedRun();
    const before = { text: files.text(), record: Buffer.from(store.held()) };
    files.failNextRename();
    await expect(configRun(files, store).decrypt()).rejects.toThrow('EIO');
    expect({ text: files.text(), record: Buffer.from(store.held()) }).toStrictEqual(before);
    expect(await configRun(files, store).load()).toMatchObject(settings);
  });

  it('leaves a file that is refused until it is encrypted again', async () => {
    const { files, store, settings } = encryptedRun();
    await configRun(files, store).decrypt();
    await expect(configRun(files, store).load()).rejects.toThrow(CONFIG_MESSAGES.configPlain(files.configPath));
    await configRun(files, store).encrypt();
    expect(await configRun(files, store).load()).toMatchObject(settings);
  });
});

describe('config.encrypt on a plain file', () => {
  it('shows every setting and encrypts those once confirmed', async () => {
    const settings = fakeConfigSettings();
    const files = fakeConfig({ text: JSON.stringify(settings) });
    await configRun(files, files.store).encrypt();
    expect(files.store.shown.map((text): unknown => JSON.parse(text))).toStrictEqual([settings]);
    expect(files.settings()).toStrictEqual(settings);
  });

  it('changes nothing when the person does not confirm', async () => {
    const text = JSON.stringify(fakeConfigSettings());
    const files = fakeConfig({ text });
    files.store.confirm = false;
    await expect(configRun(files, files.store).encrypt()).rejects.toThrow(CONFIG_MESSAGES.configNotConfirmed);
    expect([files.text(), files.store.opens]).toStrictEqual([text, 0]);
  });

  it('encrypts what was confirmed, not a file swapped in while the PIN is typed', async () => {
    const settings = fakeConfigSettings();
    const files = fakeConfig({ text: JSON.stringify(settings) });
    files.store.beforeWork = (): void => files.setText(files.configPath, JSON.stringify(fakeConfigSettings()));
    await configRun(files, files.store).encrypt();
    expect(files.settings()).toStrictEqual(settings);
  });

  it('keeps a configuration another run encrypted while the PIN is typed', async () => {
    const files = fakeConfig();
    const other = fakeConfig({ config: fakeConfigSettings() }).text() ?? '';
    files.store.beforeWork = (): void => files.setText(files.configPath, other);
    await expect(configRun(files, files.store).encrypt()).rejects.toThrow(CONFIG_MESSAGES.configAlreadyEncrypted);
    expect(files.text()).toBe(other);
  });

  it('sends a language in the file to its own file', async () => {
    const files = fakeConfig({ text: JSON.stringify({ language: faker.helpers.arrayElement(LOCALES) }) });
    await expect(configRun(files, files.store).encrypt()).rejects.toThrow(CONFIG_MESSAGES.languageInFile);
  });

  it('encrypts the defaults when there is no file, asking nothing', async () => {
    const files = fakeConfig();
    await configRun(files, files.store).encrypt();
    expect(files.store.shown).toStrictEqual([]);
    expect(await configRun(files, files.store).load()).toMatchObject(DEFAULT_SETTINGS);
  });
});

describe('config.state', () => {
  it.each([
    ['none', {}],
    ['refused', { text: JSON.stringify(fakeConfigSettings()) }],
    ['refused', { text: faker.lorem.word() }],
  ])('is %s without an encrypted file', async (kind, options) => {
    const files = fakeConfig(options);
    expect(await configRun(files, files.store).state()).toStrictEqual({ kind });
  });
});
