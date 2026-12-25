import { faker } from '@faker-js/faker';
import { randomBytes } from 'node:crypto';
import { expect, describe, test as it } from 'vitest';
import { fakeConfig } from '#src/testing/fake-config.ts';
import { configRun, encryptedRun } from '#src/testing/config-run.ts';
import type { FakeConfig } from '#src/testing/fake-services.types.ts';
import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import { DEFAULT_SETTINGS } from '#src/core/config/config.constants.ts';
import { createConfigModule } from '#src/core/config/config.module.ts';
import { FakeConfigKeyStore } from '#src/testing/fake-config-key-store.ts';
import type { ConfigKeySlot, ConfigKeyStore } from '#src/core/config/config.types.ts';
import { fakeApiKey, fakeServiceUrl, fakeConfigKeyRecord } from '#src/testing/faker.ts';

/**
 * A card that another run saves through first, the moment this run opens it: the window while this run waits for the
 * card and the PIN, after it read the file.
 *
 * @param {FakeConfig} files - The configuration files both runs share.
 * @param {FakeConfigKeyStore} store - The card both runs share.
 * @param {string} queueService - What the other run saves.
 *
 * @returns {ConfigKeyStore<unknown>} The card as this run sees it.
 */
function racedBy(files: FakeConfig, store: FakeConfigKeyStore, queueService: string): ConfigKeyStore<unknown> {
  const race: { pending: boolean } = { pending: true };
  return {
    open: async <T>(
      serial: string | undefined,
      context: unknown,
      work: (slot: ConfigKeySlot) => Promise<T>,
    ): Promise<T> => {
      if (race.pending) {
        race.pending = false;
        await configRun(files, store).update((settings) => ({ ...settings, queueService }));
      }
      return await store.open(serial, context, work);
    },
  };
}

describe('config.load', () => {
  it('round-trips every setting through the card', async () => {
    const { files, store, settings } = encryptedRun();
    expect(await configRun(files, store).load()).toStrictEqual({
      ...settings,
      apiKey: undefined,
      path: files.configPath,
    });
  });

  it('leaves only the envelope readable in the file', () => {
    const { files, settings } = encryptedRun();
    const text = files.text() ?? '';
    expect(Object.keys(JSON.parse(text))).toStrictEqual(['encrypted']);
    expect(text).not.toContain(settings.queueService);
    expect(text).not.toContain(settings.bitcoin.esplora.signet);
  });

  it('tells which card the first save picked', async () => {
    const files = fakeConfig();
    const { store } = files;
    await configRun(files, store).update((settings) => settings);
    expect(await configRun(files, store).state()).toStrictEqual({ kind: 'encrypted', card: store.serial });
  });

  it('unlocks the card once per run', async () => {
    const { files, store } = encryptedRun();
    const config = configRun(files, store);
    const before = store.opens;
    await config.load();
    await config.load();
    expect(store.opens - before).toBe(1);
  });

  it('unlocks again after destroy', async () => {
    const { files, store } = encryptedRun();
    const config = configRun(files, store);
    await config.load();
    config.destroy();
    const before = store.opens;
    await config.load();
    expect(store.opens - before).toBe(1);
  });

  it('writes nothing to the card or the file when it loads', async () => {
    const { files, store } = encryptedRun();
    const writes = store.writes.length;
    const text = files.text();
    await configRun(files, store).load();
    expect(store.writes).toHaveLength(writes);
    expect(files.text()).toBe(text);
  });
});

describe('config.load refusals', () => {
  it('refuses a file edited by hand', async () => {
    const { files, store } = encryptedRun();
    const text = files.text() ?? '';
    files.setText(files.configPath, text.replace('"version": 1', '"version":1'));
    await expect(configRun(files, store).load()).rejects.toThrow(CONFIG_MESSAGES.configNotLatest);
  });

  it('refuses an older copy put back', async () => {
    const { files, store } = encryptedRun();
    const older = files.text() ?? '';
    await configRun(files, store).update((settings) => ({ ...settings, queueService: fakeServiceUrl() }));
    files.setText(files.configPath, older);
    await expect(configRun(files, store).load()).rejects.toThrow(CONFIG_MESSAGES.configNotLatest);
  });

  it('refuses a card that holds no key', async () => {
    const { files } = encryptedRun();
    const store = new FakeConfigKeyStore();
    const other = configRun(files, store);
    await expect(other.load()).rejects.toThrow();
  });

  it('asks before replacing a key already on the card, and stops on no', async () => {
    const files = fakeConfig();
    const record = fakeConfigKeyRecord();
    const store = new FakeConfigKeyStore({ replace: false }, record);
    await expect(configRun(files, store).setApiKey(fakeApiKey())).rejects.toThrow(CONFIG_MESSAGES.configEncryptAborted);
    expect(store.held()).toStrictEqual(record);
    expect(await configRun(files, store).state()).toStrictEqual({ kind: 'none' });
  });

  it('replaces a key already on the card on yes, and saves with the new one', async () => {
    const files = fakeConfig();
    const record = fakeConfigKeyRecord();
    const store = new FakeConfigKeyStore({ replace: true }, record);
    const apiKey = fakeApiKey();
    await configRun(files, store).setApiKey(apiKey);
    expect(store.held()).not.toStrictEqual(record);
    expect((await configRun(files, store).load()).apiKey).toBe(apiKey);
  });
});

describe('config.update on an encrypted file', () => {
  it('writes a new key to the card on every save', async () => {
    const { files, store } = encryptedRun();
    const queueService = fakeServiceUrl();
    await configRun(files, store).update((settings) => ({ ...settings, queueService: fakeServiceUrl() }));
    await configRun(files, store).update((settings) => ({ ...settings, queueService }));
    const keys = store.writes.map((record) => record.subarray(0, 32).toString('hex'));
    expect(new Set(keys).size).toBe(keys.length);
    expect((await configRun(files, store).load()).queueService).toBe(queueService);
  });

  it('keeps a change another run saved in between', async () => {
    const { files, store, settings } = encryptedRun();
    const first = configRun(files, store);
    await first.load();
    const queueService = fakeServiceUrl();
    await configRun(files, store).update((saved) => ({ ...saved, queueService }));
    const config = await first.update((saved) => ({ ...saved, bitcoin: DEFAULT_SETTINGS.bitcoin }));
    expect(config.queueService).toBe(queueService);
    expect(config.bitcoin).toStrictEqual(DEFAULT_SETTINGS.bitcoin);
    expect(config.txServices).toStrictEqual(settings.txServices);
  });

  it('loads the file another run saved while this one waited for the PIN', async () => {
    const { files, store } = encryptedRun();
    const queueService = fakeServiceUrl();
    const config = createConfigModule(files.sources, racedBy(files, store, queueService), randomBytes);
    expect((await config.load()).queueService).toBe(queueService);
  });

  it('changes the file another run saved while this one waited for the PIN', async () => {
    const { files, store } = encryptedRun();
    const queueService = fakeServiceUrl();
    const config = createConfigModule(files.sources, racedBy(files, store, queueService), randomBytes);
    await config.update((settings) => ({ ...settings, bitcoin: DEFAULT_SETTINGS.bitcoin }));
    expect(await configRun(files, store).load()).toMatchObject({
      queueService,
      bitcoin: DEFAULT_SETTINGS.bitcoin,
    });
  });

  it('finishes a save whose last step failed, on the next load', async () => {
    const { files, store } = encryptedRun();
    const queueService = fakeServiceUrl();
    files.failNextRename();
    await expect(configRun(files, store).update((settings) => ({ ...settings, queueService }))).rejects.toThrow();
    expect((await configRun(files, store).load()).queueService).toBe(queueService);
    expect(files.textAt(`${files.configPath}.tmp`)).toBeUndefined();
  });

  it('names a leftover temporary file that does not match the card', async () => {
    const { files, store } = encryptedRun();
    const tmp = `${files.configPath}.tmp`;
    files.setText(files.configPath, (files.text() ?? '').replace('"version": 1', '"version":1'));
    files.setText(tmp, faker.lorem.paragraph());
    await expect(configRun(files, store).load()).rejects.toThrow(CONFIG_MESSAGES.configTempLeftover(tmp));
  });
});
