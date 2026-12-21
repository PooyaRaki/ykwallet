import { faker } from '@faker-js/faker';
import { randomBytes } from 'node:crypto';
import { expect, describe, test as it } from 'vitest';
import { fakeConfig } from '#src/testing/fake-config.ts';
import type { FakeConfig } from '#src/testing/fake-services.types.ts';
import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import { createConfigModule } from '#src/core/config/config.module.ts';
import { FakeConfigKeyStore } from '#src/testing/fake-config-key-store.ts';
import { fakeServiceUrl, fakeConfigKeyRecord } from '#src/testing/faker.ts';
import { configRun, encryptedRun, fakeConfigSettings } from '#src/testing/config-run.ts';
import type { ConfigKeySlot, ConfigKeyStore, EncryptionAnswer } from '#src/core/config/config.types.ts';

/**
 * A card that another run saves through first, the moment this run opens it: the window while this run waits for the
 * card and the PIN, after it read the file.
 *
 * @param {FakeConfig} files - The configuration files both runs share.
 * @param {FakeConfigKeyStore} store - The card both runs share.
 * @param {string} queueService - What the other run saves.
 *
 * @returns {ConfigKeyStore<undefined>} The card as this run sees it.
 */
function racedBy(files: FakeConfig, store: FakeConfigKeyStore, queueService: string): ConfigKeyStore<undefined> {
  const race: { pending: boolean } = { pending: true };
  return {
    open: async <T>(
      serial: string | undefined,
      context: undefined,
      work: (slot: ConfigKeySlot) => Promise<T>,
    ): Promise<T> => {
      if (race.pending) {
        race.pending = false;
        await configRun(files, store).update((file) => ({ ...file, queueService }));
      }
      return await store.open(serial, context, work);
    },
    offerEncryption: (): Promise<EncryptionAnswer | undefined> => store.offerEncryption(),
  };
}

describe('config.encrypt and config.load', () => {
  it('round-trips every setting through the card', async () => {
    const { files, store, settings } = await encryptedRun();
    expect(await configRun(files, store).load()).toStrictEqual({
      ...settings,
      encryptionPrompt: undefined,
      apiKey: undefined,
      path: files.configPath,
    });
  });

  it('leaves only the envelope readable in the file', async () => {
    const { files, settings } = await encryptedRun();
    const text = files.text() ?? '';
    expect(Object.keys(JSON.parse(text))).toStrictEqual(['encrypted']);
    expect(text).not.toContain(settings.queueService);
    expect(text).not.toContain(settings.mode);
    expect(text).not.toContain(settings.bitcoin.esplora.signet);
  });

  it('reports the card it used', async () => {
    const files = fakeConfig({ config: fakeConfigSettings() });
    const store = new FakeConfigKeyStore();
    expect(await configRun(files, store).encrypt()).toBe(store.serial);
    expect(await configRun(files, store).state()).toStrictEqual({ kind: 'encrypted', card: store.serial });
  });

  it('unlocks the card once per run', async () => {
    const { files, store } = await encryptedRun();
    const config = configRun(files, store);
    const before = store.opens;
    await config.load();
    await config.load();
    expect(store.opens - before).toBe(1);
  });

  it('unlocks again after destroy', async () => {
    const { files, store } = await encryptedRun();
    const config = configRun(files, store);
    await config.load();
    config.destroy();
    const before = store.opens;
    await config.load();
    expect(store.opens - before).toBe(1);
  });

  it('writes nothing to the card or the file when it loads', async () => {
    const { files, store } = await encryptedRun();
    const writes = store.writes.length;
    const text = files.text();
    await configRun(files, store).load();
    expect(store.writes).toHaveLength(writes);
    expect(files.text()).toBe(text);
  });
});

describe('config.load refusals', () => {
  it('refuses a file edited by hand', async () => {
    const { files, store } = await encryptedRun();
    const text = files.text() ?? '';
    files.setText(files.configPath, text.replace('"version": 1', '"version":1'));
    await expect(configRun(files, store).load()).rejects.toThrow(CONFIG_MESSAGES.configNotLatest);
  });

  it('refuses an older copy put back', async () => {
    const { files, store } = await encryptedRun();
    const older = files.text() ?? '';
    await configRun(files, store).update((file) => ({ ...file, queueService: fakeServiceUrl() }));
    files.setText(files.configPath, older);
    await expect(configRun(files, store).load()).rejects.toThrow(CONFIG_MESSAGES.configNotLatest);
  });

  it('refuses a card that holds no key', async () => {
    const { files } = await encryptedRun();
    const store = new FakeConfigKeyStore();
    const other = configRun(files, store);
    await expect(other.load()).rejects.toThrow();
  });

  it('asks before replacing a key already on the card, and stops on no', async () => {
    const files = fakeConfig({ config: fakeConfigSettings() });
    const record = fakeConfigKeyRecord();
    const store = new FakeConfigKeyStore({ replace: false }, record);
    await expect(configRun(files, store).encrypt()).rejects.toThrow(CONFIG_MESSAGES.configEncryptAborted);
    expect(store.held()).toStrictEqual(record);
    expect(await configRun(files, store).state()).toStrictEqual({ kind: 'plain' });
  });

  it('refuses to encrypt twice', async () => {
    const { files, store } = await encryptedRun();
    await expect(configRun(files, store).encrypt()).rejects.toThrow(CONFIG_MESSAGES.configAlreadyEncrypted);
  });
});

describe('config.update on an encrypted file', () => {
  it('writes a new key to the card on every save', async () => {
    const { files, store } = await encryptedRun();
    await configRun(files, store).update((file) => ({ ...file, mode: 'offline' }));
    await configRun(files, store).update((file) => ({ ...file, mode: 'online' }));
    const keys = store.writes.map((record) => record.subarray(0, 32).toString('hex'));
    expect(new Set(keys).size).toBe(keys.length);
    expect((await configRun(files, store).load()).mode).toBe('online');
  });

  it('keeps a change another run saved in between', async () => {
    const { files, store, settings } = await encryptedRun();
    const first = configRun(files, store);
    await first.load();
    const queueService = fakeServiceUrl();
    await configRun(files, store).update((file) => ({ ...file, queueService }));
    const config = await first.update((file) => ({ ...file, mode: 'offline' }));
    expect(config.queueService).toBe(queueService);
    expect(config.txServices).toStrictEqual(settings.txServices);
  });

  it('loads the file another run saved while this one waited for the PIN', async () => {
    const { files, store } = await encryptedRun();
    const queueService = fakeServiceUrl();
    const config = createConfigModule(files.sources, racedBy(files, store, queueService), randomBytes);
    expect((await config.load()).queueService).toBe(queueService);
  });

  it('changes the file another run saved while this one waited for the PIN', async () => {
    const { files, store } = await encryptedRun();
    const queueService = fakeServiceUrl();
    const config = createConfigModule(files.sources, racedBy(files, store, queueService), randomBytes);
    await config.update((file) => ({ ...file, mode: 'offline' }));
    expect(await configRun(files, store).load()).toMatchObject({ queueService, mode: 'offline' });
  });

  it('finishes a save whose last step failed, on the next load', async () => {
    const { files, store } = await encryptedRun();
    const queueService = fakeServiceUrl();
    files.failNextRename();
    await expect(configRun(files, store).update((file) => ({ ...file, queueService }))).rejects.toThrow();
    expect((await configRun(files, store).load()).queueService).toBe(queueService);
    expect(files.textAt(`${files.configPath}.tmp`)).toBeUndefined();
  });

  it('names a leftover temporary file that does not match the card', async () => {
    const { files, store } = await encryptedRun();
    const tmp = `${files.configPath}.tmp`;
    files.setText(files.configPath, (files.text() ?? '').replace('"version": 1', '"version":1'));
    files.setText(tmp, faker.lorem.paragraph());
    await expect(configRun(files, store).load()).rejects.toThrow(CONFIG_MESSAGES.configTempLeftover(tmp));
  });
});
