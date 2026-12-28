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

/** An API key the environment check refuses: it holds a space. */
const MALFORMED_API_KEY = `${fakeApiKey()} ${fakeApiKey()}`;

describe('config.remove', () => {
  it('deletes the file of the card, and the defaults hold again', async () => {
    const { files, wiped } = resetRun();
    expect(await boundConfig(files, wiped).remove()).toStrictEqual({ kind: 'encrypted' });
    expect(files.text()).toBeUndefined();
    expect(await boundConfig(files, wiped).load()).toMatchObject(DEFAULT_SETTINGS);
  });

  it('finds and deletes the file although YKWALLET_API_KEY is malformed', async () => {
    const files = fakeConfig({ config: {}, environment: { YKWALLET_API_KEY: MALFORMED_API_KEY } });
    const config = boundConfig(files);
    expect(await config.state()).toStrictEqual({ kind: 'encrypted' });
    expect(await config.remove()).toStrictEqual({ kind: 'encrypted' });
    expect(files.text()).toBeUndefined();
  });

  it('does nothing without a file, and leaves the one of another card alone', async () => {
    const { files, text } = resetRun();
    expect(await boundConfig(files, new FakeConfigKeySlot()).remove()).toStrictEqual({ kind: 'none' });
    expect(files.text()).toBe(text);
  });

  it.each([
    ['plain', '{}', CONFIG_MESSAGES.configPlain],
    ['not JSON', faker.lorem.paragraph(), CONFIG_MESSAGES.configNotJson],
  ])('fails and keeps a file that is %s', async (_name, text, refusal) => {
    const files = fakeConfig({ text });
    await expect(boundConfig(files).remove()).rejects.toThrow(refusal(files.configPath));
    expect(files.text()).toBe(text);
  });

  it('fails and keeps a file it cannot read', async () => {
    const { files, wiped, text } = resetRun();
    files.failNextRead();
    await expect(boundConfig(files, wiped).remove()).rejects.toThrow(`EIO: read ${files.configPath}`);
    expect(files.text()).toBe(text);
  });
});

describe('saving after a reset of the card', () => {
  it('starts over from the defaults on yes, in place of the old file', async () => {
    const { files, wiped } = resetRun();
    const apiKey = fakeApiKey();
    await boundConfig(files, wiped).setApiKey(apiKey);
    expect(await boundConfig(files, wiped).load()).toMatchObject({ ...DEFAULT_SETTINGS, apiKey });
  });

  it('changes nothing on no, and says what to do', async () => {
    const { files, wiped, text } = resetRun(false);
    await expect(boundConfig(files, wiped).setApiKey(fakeApiKey())).rejects.toThrow(
      CONFIG_MESSAGES.noConfigKeyOnCard(files.configPath),
    );
    expect([files.text(), wiped.writes]).toStrictEqual([text, []]);
  });

  it('keeps the old file when the new settings are invalid', async () => {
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
