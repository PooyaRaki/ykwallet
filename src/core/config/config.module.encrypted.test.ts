import { faker } from '@faker-js/faker';
import { randomBytes } from 'node:crypto';
import { expect, describe, test as it } from 'vitest';
import { encryptedRun } from '#src/testing/config-run.ts';
import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import { fakeConfig, boundConfig } from '#src/testing/fake-config.ts';
import { createConfigModule } from '#src/core/config/config.module.ts';
import { DEFAULT_SETTINGS } from '#src/core/config/config.constants.ts';
import { FakeConfigKeySlot } from '#src/testing/fake-config-key-slot.ts';
import { fakeApiKey, fakeServiceUrl, fakeConfigKeyRecord } from '#src/testing/faker.ts';

describe('config.load', () => {
  it('round-trips every setting through the card', async () => {
    const { files, slot, settings } = encryptedRun();
    expect(await boundConfig(files, slot).load()).toStrictEqual({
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

  it('is encrypted after the first save', async () => {
    const config = boundConfig(fakeConfig());
    await config.update((settings) => settings);
    expect(await config.state()).toStrictEqual({ kind: 'encrypted' });
  });

  it('reads the key from the card once per run', async () => {
    const { files, slot } = encryptedRun();
    const config = boundConfig(files, slot);
    const before = slot.reads;
    await config.load();
    await config.load();
    expect(slot.reads - before).toBe(1);
  });

  it('reads the key again after destroy', async () => {
    const { files, slot } = encryptedRun();
    const config = boundConfig(files, slot);
    await config.load();
    config.destroy();
    const before = slot.reads;
    await config.load();
    expect(slot.reads - before).toBe(1);
  });

  it('writes nothing to the card or the file when it loads', async () => {
    const { files, slot } = encryptedRun();
    const writes = slot.writes.length;
    const text = files.text();
    await boundConfig(files, slot).load();
    expect(slot.writes).toHaveLength(writes);
    expect(files.text()).toBe(text);
  });
});

describe('config.load refusals', () => {
  it('refuses a file edited by hand', async () => {
    const { files, slot } = encryptedRun();
    const text = files.text() ?? '';
    files.setText(files.configPath, text.replace('"version": 1', '"version":1'));
    await expect(boundConfig(files, slot).load()).rejects.toThrow(CONFIG_MESSAGES.configNotLatest(files.configPath));
  });

  it('refuses an older copy put back', async () => {
    const { files, slot } = encryptedRun();
    const older = files.text() ?? '';
    await boundConfig(files, slot).update((settings) => ({ ...settings, queueService: fakeServiceUrl() }));
    files.setText(files.configPath, older);
    await expect(boundConfig(files, slot).load()).rejects.toThrow(CONFIG_MESSAGES.configNotLatest(files.configPath));
  });

  it('refuses a card that holds no key', async () => {
    const { files, slot } = encryptedRun();
    const wiped = boundConfig(files, new FakeConfigKeySlot({ serial: slot.serial }));
    await expect(wiped.load()).rejects.toThrow(CONFIG_MESSAGES.noConfigKeyOnCard(files.configPath));
  });

  it('asks before replacing a key already on the card, and stops on no', async () => {
    const files = fakeConfig();
    const record = fakeConfigKeyRecord();
    const slot = new FakeConfigKeySlot({ replace: false }, record);
    await expect(boundConfig(files, slot).setApiKey(fakeApiKey())).rejects.toThrow(
      CONFIG_MESSAGES.configEncryptAborted,
    );
    expect(slot.held()).toStrictEqual(record);
    expect(await boundConfig(files, slot).state()).toStrictEqual({ kind: 'none' });
  });

  it('replaces a key already on the card on yes, and saves with the new one', async () => {
    const files = fakeConfig();
    const record = fakeConfigKeyRecord();
    const slot = new FakeConfigKeySlot({ replace: true }, record);
    const apiKey = fakeApiKey();
    await boundConfig(files, slot).setApiKey(apiKey);
    expect(slot.held()).not.toStrictEqual(record);
    expect((await boundConfig(files, slot).load()).apiKey).toBe(apiKey);
  });
});

describe('config.update on an encrypted file', () => {
  it('writes a new key to the card on every save', async () => {
    const { files, slot } = encryptedRun();
    const queueService = fakeServiceUrl();
    await boundConfig(files, slot).update((settings) => ({ ...settings, queueService: fakeServiceUrl() }));
    await boundConfig(files, slot).update((settings) => ({ ...settings, queueService }));
    const keys = slot.writes.map((record) => record.subarray(0, 32).toString('hex'));
    expect(new Set(keys).size).toBe(keys.length);
    expect((await boundConfig(files, slot).load()).queueService).toBe(queueService);
  });

  it('keeps a change another run saved in between', async () => {
    const { files, slot, settings } = encryptedRun();
    const first = boundConfig(files, slot);
    await first.load();
    const queueService = fakeServiceUrl();
    await boundConfig(files, slot).update((saved) => ({ ...saved, queueService }));
    const config = await first.update((saved) => ({ ...saved, bitcoin: DEFAULT_SETTINGS.bitcoin }));
    expect(config.queueService).toBe(queueService);
    expect(config.bitcoin).toStrictEqual(DEFAULT_SETTINGS.bitcoin);
    expect(config.txServices).toStrictEqual(settings.txServices);
  });

  it('finishes a save whose last step failed, on the next load', async () => {
    const { files, slot } = encryptedRun();
    const queueService = fakeServiceUrl();
    files.failNextRename();
    await expect(boundConfig(files, slot).update((settings) => ({ ...settings, queueService }))).rejects.toThrow();
    expect((await boundConfig(files, slot).load()).queueService).toBe(queueService);
    expect(files.textAt(`${files.configPath}.tmp`)).toBeUndefined();
  });

  it('names a leftover temporary file that does not match the card', async () => {
    const { files, slot } = encryptedRun();
    const tmp = `${files.configPath}.tmp`;
    files.setText(files.configPath, (files.text() ?? '').replace('"version": 1', '"version":1'));
    files.setText(tmp, faker.lorem.paragraph());
    await expect(boundConfig(files, slot).load()).rejects.toThrow(CONFIG_MESSAGES.configTempLeftover(tmp));
  });
});

describe('the configurations of two cards', () => {
  it('are kept apart: each card loads and changes its own', async () => {
    const { files, slot, settings } = encryptedRun();
    const second = new FakeConfigKeySlot();
    const text = files.text();
    const held = slot.held();

    expect((await boundConfig(files, second).load()).txServices).toStrictEqual(DEFAULT_SETTINGS.txServices);
    const queueService = fakeServiceUrl();
    await boundConfig(files, second).update((saved) => ({ ...saved, queueService }));

    expect((await boundConfig(files, second).load()).queueService).toBe(queueService);
    expect((await boundConfig(files, slot).load()).queueService).toBe(settings.queueService);
    expect([files.text(), slot.held()]).toStrictEqual([text, held]);
  });

  it('are not mixed up when one run uses both', async () => {
    const { files, slot, settings } = encryptedRun();
    const [second, queueService] = [new FakeConfigKeySlot(), fakeServiceUrl()];
    await boundConfig(files, second).update((saved) => ({ ...saved, queueService }));
    const config = createConfigModule(files.sources, randomBytes);

    expect((await config.load(slot)).queueService).toBe(settings.queueService);
    expect((await config.load(second)).queueService).toBe(queueService);
    expect((await config.load(slot)).queueService).toBe(settings.queueService);
  });

  it.each([
    ['no key', undefined],
    ['its own key', fakeConfigKeyRecord()],
  ])('are refused under the other card’s name, when that card holds %s', async (_name, record) => {
    const { files, slot } = encryptedRun();
    const second = new FakeConfigKeySlot({}, record);
    const path = files.configPath.replace(slot.serial, second.serial);
    files.setText(path, files.text() ?? '');
    const refusal = record === undefined ? CONFIG_MESSAGES.noConfigKeyOnCard : CONFIG_MESSAGES.configNotLatest;

    await expect(boundConfig(files, second).load()).rejects.toThrow(refusal(path));
    second.startOver = false;
    await expect(boundConfig(files, second).setApiKey(fakeApiKey())).rejects.toThrow(refusal(path));
    expect(second.writes).toStrictEqual([]);
  });
});
