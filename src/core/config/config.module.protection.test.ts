import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { fakeConfig, boundConfig } from '#src/testing/fake-config.ts';
import { DEFAULT_SETTINGS } from '#src/core/config/config.constants.ts';
import { encryptedRun, fakeConfigSettings } from '#src/testing/config-run.ts';
import { fakeApiKey, fakeSerial, fakeServiceUrl } from '#src/testing/faker.ts';

describe('the API key in an encrypted file', () => {
  it('is stored and read back', async () => {
    const { files } = encryptedRun();
    const apiKey = fakeApiKey();
    await boundConfig(files).setApiKey(apiKey);
    expect((await boundConfig(files).load()).apiKey).toBe(apiKey);
    expect(files.text()).not.toContain(apiKey);
  });

  it('loses to YKWALLET_API_KEY', async () => {
    const environmentKey = fakeApiKey();
    const { files } = encryptedRun({ YKWALLET_API_KEY: environmentKey });
    await boundConfig(files).setApiKey(fakeApiKey());
    expect((await boundConfig(files).load()).apiKey).toBe(environmentKey);
  });

  it('survives a settings change', async () => {
    const { files } = encryptedRun();
    const apiKey = fakeApiKey();
    await boundConfig(files).setApiKey(apiKey);
    await boundConfig(files).update((settings) => ({ ...settings, queueService: fakeServiceUrl() }));
    expect((await boundConfig(files).load()).apiKey).toBe(apiKey);
  });

  it('creates the configuration when there is none', async () => {
    const files = fakeConfig();
    const apiKey = fakeApiKey();
    await boundConfig(files).setApiKey(apiKey);
    expect(files.settings()).toStrictEqual({
      txServices: {},
      bitcoin: DEFAULT_SETTINGS.bitcoin,
      apiKey,
    });
  });
});

describe('config.state', () => {
  it.each([
    ['none', {}],
    ['refused', { text: JSON.stringify(fakeConfigSettings()) }],
    ['refused', { text: faker.lorem.word() }],
  ])('is %s without an encrypted file', async (kind, options) => {
    const files = fakeConfig(options);
    expect(await boundConfig(files).state()).toStrictEqual({ kind });
  });

  it('is none for a card without a file, although another card has one', async () => {
    const { files } = encryptedRun();
    expect(await boundConfig(files).state(fakeSerial())).toStrictEqual({ kind: 'none' });
  });
});
