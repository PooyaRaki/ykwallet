import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import { DEFAULT_CONFIG_FILE } from '#src/core/config/config.constants.ts';
import { fakeBytes, fakeApiKey, fakeSerial, fakeChainId, fakeServiceUrl } from '#src/testing/faker.ts';
import {
  configFileSchema,
  protectedSettingsSchema,
  encryptedConfigFileSchema,
} from '#src/core/config/config.schemas.ts';

/**
 * A well-formed encrypted configuration file with random content.
 *
 * @returns {{ encrypted: Record<string, unknown> }} The file as JSON would parse it.
 */
function fakeEncryptedFile(): { encrypted: Record<string, unknown> } {
  return {
    encrypted: {
      version: 1,
      card: fakeSerial(),
      iv: fakeBytes(12).toString('base64'),
      tag: fakeBytes(16).toString('base64'),
      data: fakeBytes(faker.number.int({ min: 1, max: 512 })).toString('base64'),
    },
  };
}

describe('the plain file schema', () => {
  it.each([true, false])('keeps encryptionPrompt %s', (encryptionPrompt) => {
    expect(configFileSchema.parse({ encryptionPrompt }).encryptionPrompt).toBe(encryptionPrompt);
  });

  it('still refuses an API key in a plain file', () => {
    expect(() => configFileSchema.parse({ apiKey: fakeApiKey() })).toThrow(CONFIG_MESSAGES.apiKeyInFile);
  });
});

describe('the encrypted settings schema', () => {
  it('accepts the API key inside the encrypted part', () => {
    const apiKey = fakeApiKey();
    const chainId = String(fakeChainId());
    const txService = fakeServiceUrl();
    expect(protectedSettingsSchema.parse({ apiKey, txServices: { [chainId]: txService } })).toStrictEqual({
      language: undefined,
      mode: 'offline',
      queueService: undefined,
      bitcoin: DEFAULT_CONFIG_FILE.bitcoin,
      txServices: { [chainId]: txService },
      apiKey,
    });
  });

  it('refuses an unknown key', () => {
    expect(() => protectedSettingsSchema.parse({ [faker.string.alpha(12)]: faker.lorem.word() })).toThrow();
  });
});

describe('the encrypted file schema', () => {
  it('accepts a well-formed file', () => {
    const file = fakeEncryptedFile();
    expect(encryptedConfigFileSchema.parse(file)).toStrictEqual(file);
  });

  it.each([
    ['another version', { version: 2 }],
    ['a serial that is not 8 upper-case hex digits', { card: fakeSerial().toLowerCase().slice(1) }],
    ['an IV that is not 12 bytes', { iv: fakeBytes(11).toString('base64') }],
    ['a tag that is not 16 bytes', { tag: fakeBytes(15).toString('base64') }],
    ['data that is not base64', { data: '!' }],
  ])('refuses %s', (_name, change) => {
    const file = fakeEncryptedFile();
    const encrypted = { ...file.encrypted, ...change };
    expect(() => encryptedConfigFileSchema.parse({ encrypted })).toThrow();
  });

  it('refuses plain settings next to the encrypted part', () => {
    expect(() => encryptedConfigFileSchema.parse({ ...fakeEncryptedFile(), mode: 'online' })).toThrow();
  });
});
