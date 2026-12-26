import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { encryptedRun } from '#src/testing/config-run.ts';
import type { FakeConfig } from '#src/testing/fake-services.types.ts';
import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import { fakeConfig, boundConfig } from '#src/testing/fake-config.ts';
import { DEFAULT_SETTINGS } from '#src/core/config/config.constants.ts';
import { FakeConfigKeySlot } from '#src/testing/fake-config-key-slot.ts';
import { fakeBytes, fakeApiKey, fakeServiceUrl, fakeConfigKeyRecord } from '#src/testing/faker.ts';

/**
 * A configuration whose card was reset, so the card holds no key any more.
 *
 * @param {boolean} [willStartOver] - What the person answers when asked to start over (yes by default).
 *
 * @returns {{ files: FakeConfig; wiped: FakeConfigKeySlot; text: string }} The files, the card and the old file's text.
 */
function resetRun(willStartOver?: boolean): { files: FakeConfig; wiped: FakeConfigKeySlot; text: string } {
  const { files, slot } = encryptedRun();
  const wiped = new FakeConfigKeySlot({ serial: slot.serial, startOver: willStartOver ?? true });
  return { files, wiped, text: files.text() ?? '' };
}

describe('config.setAside', () => {
  it('moves the file of the card aside, and the defaults hold again', async () => {
    const { files, wiped, text } = resetRun();
    const aside = `${files.configPath}.old`;
    expect(await boundConfig(files, wiped).setAside()).toBe(aside);
    expect([files.text(), files.textAt(aside)]).toStrictEqual([undefined, text]);
    expect(await boundConfig(files, wiped).load()).toMatchObject(DEFAULT_SETTINGS);
  });

  it.each([
    ['there is no file', {}],
    ['the file is plain', { text: '{}' }],
    ['the file is not JSON', { text: faker.lorem.paragraph() }],
  ])('leaves the disk alone when %s', async (_name, options) => {
    const files = fakeConfig(options);
    expect(await boundConfig(files).setAside()).toBeUndefined();
    expect(files.text()).toBe('text' in options ? options.text : undefined);
  });

  it('leaves the file of another card alone', async () => {
    const { files, text } = resetRun();
    expect(await boundConfig(files, new FakeConfigKeySlot()).setAside()).toBeUndefined();
    expect(files.text()).toBe(text);
  });
});

describe('saving after a reset of the card', () => {
  it('starts over from the defaults on yes, and keeps the old file aside', async () => {
    const { files, wiped, text } = resetRun();
    const apiKey = fakeApiKey();
    await boundConfig(files, wiped).setApiKey(apiKey);
    expect(await boundConfig(files, wiped).load()).toMatchObject({ ...DEFAULT_SETTINGS, apiKey });
    expect(files.textAt(`${files.configPath}.old`)).toBe(text);
  });

  it('changes nothing on no, and says what to do', async () => {
    const { files, wiped, text } = resetRun(false);
    await expect(boundConfig(files, wiped).setApiKey(fakeApiKey())).rejects.toThrow(
      CONFIG_MESSAGES.noConfigKeyOnCard(files.configPath),
    );
    expect([files.text(), wiped.writes]).toStrictEqual([text, []]);
  });

  it('moves nothing when the new settings are invalid', async () => {
    const { files, wiped, text } = resetRun();
    const change = boundConfig(files, wiped).update((saved) => ({ ...saved, queueService: faker.lorem.word() }));
    await expect(change).rejects.toThrow(CONFIG_MESSAGES.configContext);
    expect([files.text(), wiped.writes]).toStrictEqual([text, []]);
  });

  it.each([
    ['another key', fakeConfigKeyRecord(), CONFIG_MESSAGES.configNotLatest],
    ['something that is no key', fakeBytes(1), CONFIG_MESSAGES.noConfigKeyOnCard],
  ])('still refuses the file when the card holds %s', async (_name, record, refusal) => {
    const { files, wiped, text } = resetRun();
    const slot = new FakeConfigKeySlot({ serial: wiped.serial }, record);
    const save = boundConfig(files, slot).update((saved) => ({ ...saved, queueService: fakeServiceUrl() }));
    await expect(save).rejects.toThrow(refusal(files.configPath));
    expect([files.text(), slot.writes]).toStrictEqual([text, []]);
  });
});
