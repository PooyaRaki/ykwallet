import { faker } from '@faker-js/faker';
import { randomBytes } from 'node:crypto';
import { hexBytes } from '#src/testing/hex-bytes.ts';
import { expect, describe, test as it } from 'vitest';
import { LOCALES } from '#src/shared/i18n/i18n.constants.ts';
import { fakeBytes, fakeSerial } from '#src/testing/faker.ts';
import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import { openConfig, sealConfig, configDigest } from '#src/core/config/config-envelope.ts';
import type { ConfigEnvelope, EncryptedConfigFile } from '#src/core/config/config.types.ts';

/**
 * Random plaintext, as the JSON of a configuration would be.
 *
 * @returns {Buffer} UTF-8 bytes of a random paragraph.
 */
function fakePlaintext(): Buffer {
  return Buffer.from(faker.lorem.paragraph(), 'utf8');
}

/**
 * The readable part of an envelope: a random card and language.
 *
 * @returns {Pick<ConfigEnvelope, 'card' | 'language'>} The fields.
 */
function fakeReadable(): Pick<ConfigEnvelope, 'card' | 'language'> {
  return { card: fakeSerial(), language: faker.helpers.arrayElement(LOCALES) };
}

/**
 * Flips one random bit of a base64 field.
 *
 * @param {string} base64 - The field's value.
 *
 * @returns {string} The same bytes with one bit changed, as base64.
 */
function flipBit(base64: string): string {
  const bytes = Buffer.from(base64, 'base64');
  const index = faker.number.int({ min: 0, max: bytes.length - 1 });
  bytes.writeUInt8(bytes.readUInt8(index) ^ (1 << faker.number.int({ min: 0, max: 7 })), index);
  return bytes.toString('base64');
}

describe('sealConfig and openConfig', () => {
  it('round-trips the plaintext', () => {
    const plain = fakePlaintext();
    const key = fakeBytes(32);
    expect(openConfig(sealConfig(plain, key, fakeReadable(), randomBytes), key)).toStrictEqual(plain);
  });

  it('records the version, the card serial and the language in the clear', () => {
    const readable = fakeReadable();
    const sealed = sealConfig(fakePlaintext(), fakeBytes(32), readable, randomBytes);
    expect(sealed.encrypted.version).toBe(1);
    expect(sealed.encrypted).toMatchObject(readable);
  });

  it('leaves no plaintext in the file', () => {
    const plain = fakePlaintext();
    const text = JSON.stringify(sealConfig(plain, fakeBytes(32), fakeReadable(), randomBytes));
    expect(text).not.toContain(plain.toString('utf8').slice(0, 12));
  });

  it('uses a new IV on every seal', () => {
    const plain = fakePlaintext();
    const key = fakeBytes(32);
    const readable = fakeReadable();
    expect(sealConfig(plain, key, readable, randomBytes).encrypted.iv).not.toBe(
      sealConfig(plain, key, readable, randomBytes).encrypted.iv,
    );
  });

  it.each(['data', 'iv', 'tag'] as const)('refuses a file whose %s changed', (field) => {
    const key = fakeBytes(32);
    const sealed = sealConfig(fakePlaintext(), key, fakeReadable(), randomBytes);
    const tampered: EncryptedConfigFile = {
      encrypted: { ...sealed.encrypted, [field]: flipBit(sealed.encrypted[field]) },
    };
    expect(() => openConfig(tampered, key)).toThrow(CONFIG_MESSAGES.configTampered);
  });

  it('refuses a file whose card serial changed', () => {
    const key = fakeBytes(32);
    const sealed = sealConfig(fakePlaintext(), key, fakeReadable(), randomBytes);
    const tampered: EncryptedConfigFile = { encrypted: { ...sealed.encrypted, card: fakeSerial() } };
    expect(() => openConfig(tampered, key)).toThrow(CONFIG_MESSAGES.configTampered);
  });

  it('refuses a file whose language changed or was added', () => {
    const key = fakeBytes(32);
    const [language, other] = faker.helpers.shuffle(LOCALES);
    for (const sealedWith of [language, undefined]) {
      const sealed = sealConfig(fakePlaintext(), key, { card: fakeSerial(), language: sealedWith }, randomBytes);
      const tampered: EncryptedConfigFile = { encrypted: { ...sealed.encrypted, language: other } };
      expect(() => openConfig(tampered, key)).toThrow(CONFIG_MESSAGES.configTampered);
    }
  });

  it('refuses another key', () => {
    const sealed = sealConfig(fakePlaintext(), fakeBytes(32), fakeReadable(), randomBytes);
    expect(() => openConfig(sealed, fakeBytes(32))).toThrow(CONFIG_MESSAGES.configTampered);
  });
});

describe('configDigest', () => {
  it('is the SHA-256 of the UTF-8 text (published vector for "abc")', () => {
    expect(configDigest('abc')).toStrictEqual(
      hexBytes('ba7816bf 8f01cfea 414140de 5dae2223 b00361a3 96177a9c b410ff61 f20015ad'),
    );
  });
});
