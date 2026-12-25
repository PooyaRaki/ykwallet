import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { fakeConfig } from '#src/testing/fake-config.ts';
import { fakeApiKey, fakeServiceUrl } from '#src/testing/faker.ts';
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
    await configRun(files, store).update((settings) => ({ ...settings, queueService: fakeServiceUrl() }));
    expect((await configRun(files, store).load()).apiKey).toBe(apiKey);
  });

  it('creates the configuration when there is none', async () => {
    const files = fakeConfig();
    const apiKey = fakeApiKey();
    await configRun(files, files.store).setApiKey(apiKey);
    expect(files.settings()).toStrictEqual({
      txServices: {},
      bitcoin: DEFAULT_SETTINGS.bitcoin,
      apiKey,
    });
  });
});

describe('the first save', () => {
  it('keeps a configuration another run saved while the PIN is typed', async () => {
    const files = fakeConfig();
    const other = fakeConfig({ config: fakeConfigSettings() }).text() ?? '';
    files.store.beforeWork = (): void => files.setText(files.configPath, other);
    const save = configRun(files, files.store).setApiKey(fakeApiKey());
    await expect(save).rejects.toThrow(CONFIG_MESSAGES.configAlreadyEncrypted);
    expect([files.text(), files.store.writes]).toStrictEqual([other, []]);
  });

  it('refuses a plain file that appears while the PIN is typed', async () => {
    const files = fakeConfig();
    const plain = JSON.stringify(fakeConfigSettings());
    files.store.beforeWork = (): void => files.setText(files.configPath, plain);
    const save = configRun(files, files.store).setApiKey(fakeApiKey());
    await expect(save).rejects.toThrow(CONFIG_MESSAGES.configPlain(files.configPath));
    expect([files.text(), files.store.writes]).toStrictEqual([plain, []]);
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
