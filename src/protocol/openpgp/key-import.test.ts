import { faker } from '@faker-js/faker';
import { it, expect, describe } from 'bun:test';
import { fakeBytes } from '#src/testing/faker.ts';
import { hexBytes } from '#src/testing/hex-bytes.ts';
import { SealedSecret } from '#src/shared/secrets/sealed-secret.ts';
import { buildKeyImportData } from '#src/protocol/openpgp/key-import.ts';

// biome-ignore lint/security/noSecrets: a function name, not a secret.
describe('buildKeyImportData', () => {
  it('is the fixed 12-byte header followed by the key', () => {
    const keyBytes = fakeBytes(32);
    const expectedKey = Buffer.from(keyBytes);

    const data = buildKeyImportData(SealedSecret.seal(keyBytes, fakeBytes));

    expect(data.length).toBe(44);
    expect(data.subarray(0, 12)).toEqual(hexBytes('4D 2A B6 00 7F 48 02 92 20 5F 48 20'));
    expect(data.subarray(12)).toEqual(expectedKey);
  });

  it.each([0, 31, 33, faker.number.int({ min: 34, max: 64 })])('refuses a %d-byte key', (length) => {
    const key = SealedSecret.seal(fakeBytes(length), fakeBytes);

    expect(() => buildKeyImportData(key)).toThrow('Private key must be 32 bytes');
  });

  it('writes no plaintext and rethrows when the key was destroyed', () => {
    const key = SealedSecret.seal(fakeBytes(32), fakeBytes);
    key.destroy();

    expect(() => buildKeyImportData(key)).toThrow('Secret destroyed');
  });
});
