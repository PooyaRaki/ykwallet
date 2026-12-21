import { expect, describe, test as it } from 'vitest';
import { fakeConfig } from '#src/testing/fake-config.ts';
import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import { fakeApiKey, fakeConfigKeyRecord } from '#src/testing/faker.ts';
import { FakeConfigKeyStore } from '#src/testing/fake-config-key-store.ts';
import { configRun, encryptedRun, fakeConfigSettings } from '#src/testing/config-run.ts';

describe('the API key in an encrypted file', () => {
  it('is stored and read back', async () => {
    const { files, store } = await encryptedRun();
    const apiKey = fakeApiKey();
    await configRun(files, store).setApiKey(apiKey);
    expect((await configRun(files, store).load()).apiKey).toBe(apiKey);
    expect(files.text()).not.toContain(apiKey);
  });

  it('loses to YKWALLET_API_KEY', async () => {
    const environmentKey = fakeApiKey();
    const { files, store } = await encryptedRun({ YKWALLET_API_KEY: environmentKey });
    await configRun(files, store).setApiKey(fakeApiKey());
    expect((await configRun(files, store).load()).apiKey).toBe(environmentKey);
  });

  it('survives a settings change', async () => {
    const { files, store } = await encryptedRun();
    const apiKey = fakeApiKey();
    await configRun(files, store).setApiKey(apiKey);
    await configRun(files, store).update((file) => ({ ...file, mode: 'offline' }));
    expect((await configRun(files, store).load()).apiKey).toBe(apiKey);
  });

  it('on a plain file, encrypts it first when the person says yes', async () => {
    const files = fakeConfig({ config: fakeConfigSettings() });
    const store = new FakeConfigKeyStore({ answer: 'yes' });
    const apiKey = fakeApiKey();
    await configRun(files, store).setApiKey(apiKey);
    expect(await configRun(files, store).state()).toStrictEqual({ kind: 'encrypted', card: store.serial });
    expect((await configRun(files, store).load()).apiKey).toBe(apiKey);
  });

  it.each(['not-now', 'never', undefined] as const)(
    'on a plain file, is refused when the answer is %s',
    async (answer) => {
      const files = fakeConfig({ config: { ...fakeConfigSettings(), encryptionPrompt: false } });
      const store = new FakeConfigKeyStore({ answer });
      await expect(configRun(files, store).setApiKey(fakeApiKey())).rejects.toThrow(
        CONFIG_MESSAGES.apiKeyNeedsEncryption,
      );
      expect(store.offers).toBe(1);
    },
  );
});

describe('config.decrypt', () => {
  it('writes the settings back as plain JSON and clears the card', async () => {
    const { files, store, settings } = await encryptedRun();
    expect(await configRun(files, store).decrypt()).toStrictEqual({ droppedApiKey: false });
    expect(JSON.parse(files.text() ?? '')).toStrictEqual(settings);
    expect(store.held()).toHaveLength(0);
  });

  it('drops a stored API key and says so', async () => {
    const { files, store } = await encryptedRun();
    const apiKey = fakeApiKey();
    await configRun(files, store).setApiKey(apiKey);
    expect(await configRun(files, store).decrypt()).toStrictEqual({ droppedApiKey: true });
    expect(files.text()).not.toContain(apiKey);
  });

  it('refuses a plain file', async () => {
    const files = fakeConfig({ config: fakeConfigSettings() });
    await expect(configRun(files, new FakeConfigKeyStore()).decrypt()).rejects.toThrow(
      CONFIG_MESSAGES.configNotEncrypted,
    );
  });
});

describe('the offer to encrypt a plain file', () => {
  it('comes after a plain save, and yes encrypts', async () => {
    const files = fakeConfig({ config: fakeConfigSettings() });
    const store = new FakeConfigKeyStore({ answer: 'yes' });
    await configRun(files, store).update((file) => ({ ...file, mode: 'offline' }));
    expect(store.offers).toBe(1);
    expect(await configRun(files, store).state()).toStrictEqual({ kind: 'encrypted', card: store.serial });
    expect((await configRun(files, store).load()).mode).toBe('offline');
  });

  it('after yes, says the plain save stands when the encryption fails', async () => {
    const files = fakeConfig({ config: fakeConfigSettings() });
    const store = new FakeConfigKeyStore({ answer: 'yes', replace: false }, fakeConfigKeyRecord());
    const saved = configRun(files, store).update((file) => ({ ...file, mode: 'offline' }));
    await expect(saved).rejects.toThrow(CONFIG_MESSAGES.savedNotEncrypted(CONFIG_MESSAGES.configEncryptAborted));
    expect(JSON.parse(files.text() ?? '')).toMatchObject({ mode: 'offline' });
  });

  it('is never made again after never', async () => {
    const files = fakeConfig({ config: fakeConfigSettings() });
    const store = new FakeConfigKeyStore({ answer: 'never' });
    await configRun(files, store).update((file) => ({ ...file, mode: 'offline' }));
    await configRun(files, store).update((file) => ({ ...file, mode: 'online' }));
    expect(store.offers).toBe(1);
    expect(JSON.parse(files.text() ?? '')).toMatchObject({ encryptionPrompt: false, mode: 'online' });
  });

  it('keeps asking after not now', async () => {
    const files = fakeConfig({ config: fakeConfigSettings() });
    const store = new FakeConfigKeyStore({ answer: 'not-now' });
    await configRun(files, store).update((file) => ({ ...file, mode: 'offline' }));
    await configRun(files, store).update((file) => ({ ...file, mode: 'online' }));
    expect(store.offers).toBe(2);
    expect(JSON.parse(files.text() ?? '')).not.toHaveProperty('encryptionPrompt');
  });

  it('is not made when the configuration is only read', async () => {
    const files = fakeConfig({ config: fakeConfigSettings() });
    const store = new FakeConfigKeyStore({ answer: 'yes' });
    await configRun(files, store).load();
    expect(store.offers).toBe(0);
  });
});
