import { faker } from '@faker-js/faker';
import { fakeBytes } from '#src/testing/faker.ts';
import { hexBytes } from '#src/testing/hex-bytes.ts';
import { vi, expect, describe, test as it } from 'vitest';
import { answering } from '#src/testing/fake-transmits.ts';
import { derivePinVerifier } from '#src/core/openpgp/kdf.ts';
import { fakeSetupCard } from '#src/testing/fake-setup-card.ts';
import { resultOrError } from '#src/testing/result-or-error.ts';
import { ApduStatusError } from '#src/core/apdu/apdu-response.ts';
import { SealedSecret } from '#src/shared/secrets/sealed-secret.ts';
import type { KdfParameters } from '#src/core/openpgp/openpgp.types.ts';
import { areAllZeroed, withAllocations } from '#src/testing/prompt-run.ts';
import { DATA_OBJECT_TAG, SECP256K1_ATTRIBUTES } from '#src/core/openpgp/openpgp.constants.ts';
import {
  putData,
  importKey,
  generateKey,
  resetUserPin,
  changeAdminPin,
  verifyAdminPin,
  keyImportHeader,
  buildKeyImportData,
  replaceResettingCode,
} from '#src/core/openpgp/openpgp-admin-commands.ts';

const none: KdfParameters = { kind: 'none' };

/**
 * Builds S2K parameters with random salts.
 *
 * @param {boolean} hasPw3Salt - Whether the KDF-DO carries a PW3 salt.
 *
 * @returns {KdfParameters} Parameters with a small iteration count.
 */
function s2k(hasPw3Salt: boolean): KdfParameters {
  return {
    kind: 'iterated-salted-s2k',
    hashAlgorithm: 'sha256',
    iterationCount: 100,
    pw1Salt: fakeBytes(8),
    pw3Salt: hasPw3Salt ? fakeBytes(8) : undefined,
  };
}

describe('verifyAdminPin', () => {
  it('sends VERIFY for PW3 and zeroes the APDU', async () => {
    const { transmit, live, copies } = answering('90 00');
    const pin = fakeBytes(8);
    await verifyAdminPin(transmit, pin, none);
    expect(copies[0]).toStrictEqual(Buffer.concat([hexBytes('00 20 00 83 08'), pin]));
    expect(live[0]?.every((byte) => byte === 0)).toBe(true);
  });

  it.each([true, false])('sends the S2K of the PW3 salt, or the PW1 salt without one (pw3 salt: %p)', async (has) => {
    const { transmit, copies } = answering('90 00');
    const kdf = s2k(has);
    const pin = fakeBytes(8);
    await verifyAdminPin(transmit, pin, kdf);
    expect(copies[0]?.subarray(5)).toStrictEqual(derivePinVerifier(pin, kdf, 'admin'));
  });

  it('refuses a 7-byte PIN before transmitting', async () => {
    const { transmit, copies } = answering('90 00');
    await expect(verifyAdminPin(transmit, fakeBytes(7), none)).rejects.toThrow('Admin PIN must be 8');
    expect(copies).toHaveLength(0);
  });

  it('reports the tries left and never the PIN', async () => {
    const { transmit } = answering('63 C2');
    const pin = fakeBytes(8);
    const error = await resultOrError(verifyAdminPin(transmit, pin, none));
    expect(String(error)).toContain('2 tries');
    expect(String(error)).not.toContain(pin.toString('hex'));
  });
});

describe('putData', () => {
  it('sends DA 00 tag with the data', async () => {
    const { transmit, copies } = answering('90 00');
    const data = fakeBytes(4);
    await putData(transmit, 0xd6, data, 'Touch policy');
    expect(copies[0]).toStrictEqual(Buffer.concat([hexBytes('00 DA 00 D6 04'), data]));
  });
});

describe('importKey', () => {
  it('sends DB 3F FF with the key import data and zeroes the APDU', async () => {
    const { transmit, live, copies } = answering('90 00');
    const keyBytes = fakeBytes(32);
    await importKey(transmit, 'signature', SealedSecret.seal(Buffer.from(keyBytes), fakeBytes));
    expect(copies[0]?.subarray(0, 5)).toStrictEqual(hexBytes('00 DB 3F FF 2C'));
    expect(copies[0]?.subarray(-32)).toStrictEqual(keyBytes);
    expect(live[0]?.every((byte) => byte === 0)).toBe(true);
  });

  it('zeroes the plaintext import data it built', async () => {
    const key = SealedSecret.seal(fakeBytes(32), fakeBytes);
    const importDataLength = keyImportHeader('signature').length + key.length;
    const { buffers } = await withAllocations(() => importKey(answering('90 00').transmit, 'signature', key));
    const built = buffers.filter((buffer) => buffer.length === importDataLength);
    expect(built).toHaveLength(1);
    expect(areAllZeroed(built)).toBe(true);
  });
});

describe('resetUserPin', () => {
  it('sends RESET RETRY COUNTER with the verifier and zeroes the APDU', async () => {
    const { transmit, live, copies } = answering('90 00');
    const kdf = s2k(true);
    const pin = fakeBytes(6);
    await resetUserPin(transmit, pin, kdf);
    expect(copies[0]).toStrictEqual(Buffer.concat([hexBytes('00 2C 02 81 20'), derivePinVerifier(pin, kdf)]));
    expect(live[0]?.every((byte) => byte === 0)).toBe(true);
  });

  it('refuses a 5-byte PIN before transmitting', async () => {
    const { transmit, copies } = answering('90 00');
    await expect(resetUserPin(transmit, fakeBytes(5), none)).rejects.toThrow('PIN must be 6');
    expect(copies).toHaveLength(0);
  });
});

describe('replaceResettingCode', () => {
  it.each([s2k(true), none])('writes the verifier of the code and zeroes the APDU', async (kdf) => {
    const { transmit, live, copies } = answering('90 00');
    const code = fakeBytes(32);
    await replaceResettingCode(transmit, code, kdf);
    expect(copies[0]).toStrictEqual(Buffer.concat([hexBytes('00 DA 00 D3 20'), derivePinVerifier(code, kdf)]));
    expect(live[0]?.every((byte) => byte === 0)).toBe(true);
  });
});

describe('changeAdminPin', () => {
  it('sends CHANGE REFERENCE DATA with old and new verifiers and zeroes the APDU', async () => {
    const { transmit, live, copies } = answering('90 00');
    const kdf = s2k(true);
    const oldPin = fakeBytes(8);
    const newPin = fakeBytes(9);
    await changeAdminPin(transmit, oldPin, newPin, kdf);
    expect(copies[0]).toStrictEqual(
      Buffer.concat([
        hexBytes('00 24 00 83 40'),
        derivePinVerifier(oldPin, kdf, 'admin'),
        derivePinVerifier(newPin, kdf, 'admin'),
      ]),
    );
    expect(live[0]?.every((byte) => byte === 0)).toBe(true);
  });

  it('validates both PINs before deriving anything from the old one', async () => {
    const oldPin = fakeBytes(8);
    const copy = vi.spyOn(Buffer, 'from');
    try {
      await expect(changeAdminPin(answering('90 00').transmit, oldPin, fakeBytes(7), none)).rejects.toThrow();
      expect(copy).not.toHaveBeenCalledWith(oldPin);
    } finally {
      copy.mockRestore();
    }
  });

  it('refuses a short new PIN before transmitting', async () => {
    const { transmit, copies } = answering('90 00');
    await expect(changeAdminPin(transmit, fakeBytes(8), fakeBytes(7), none)).rejects.toThrow('Admin PIN must be 8');
    expect(copies).toHaveLength(0);
  });
});

describe('generateKey', () => {
  it('returns the key the card generated', async () => {
    const card = fakeSetupCard();
    await verifyAdminPin(card.transmit, card.adminPin, none);
    await putData(card.transmit, DATA_OBJECT_TAG.SIGNATURE_ATTRIBUTES, SECP256K1_ATTRIBUTES, 'key attributes');
    const publicKey = await generateKey(card.transmit, 'signature');
    expect(publicKey).toStrictEqual(card.state.publicKey ?? Buffer.alloc(0));
    expect(publicKey).toHaveLength(65);
    expect(publicKey.at(0)).toBe(0x04);
  });

  it('is refused before the admin PIN is verified', async () => {
    const card = fakeSetupCard();
    const error = await resultOrError(generateKey(card.transmit, 'signature'));
    expect(error).toBeInstanceOf(ApduStatusError);
    expect(error).toHaveProperty('statusWord', 0x69_82);
  });
});

describe('buildKeyImportData', () => {
  it('is the fixed 12-byte header followed by the key', () => {
    const keyBytes = fakeBytes(32);
    const expectedKey = Buffer.from(keyBytes);

    const data = buildKeyImportData('signature', SealedSecret.seal(keyBytes, fakeBytes));

    expect(data).toHaveLength(44);
    expect(data.subarray(0, 12)).toStrictEqual(hexBytes('4D 2A B6 00 7F 48 02 92 20 5F 48 20'));
    expect(data.subarray(12)).toStrictEqual(expectedKey);
  });

  it('builds the authentication import header with CRT A4 00', () => {
    const keyBytes = fakeBytes(32);
    const expectedKey = Buffer.from(keyBytes);

    const data = buildKeyImportData('authentication', SealedSecret.seal(keyBytes, fakeBytes));

    expect(data.subarray(0, 12)).toStrictEqual(hexBytes('4D 2A A4 00 7F 48 02 92 20 5F 48 20'));
    expect(data.subarray(12)).toStrictEqual(expectedKey);
  });

  it.each([0, 31, 33, faker.number.int({ min: 34, max: 64 })])('refuses a %d-byte key', (length) => {
    const key = SealedSecret.seal(fakeBytes(length), fakeBytes);

    expect(() => buildKeyImportData('signature', key)).toThrow('Private key must be 32 bytes');
  });

  it('writes no plaintext and rethrows when the key was destroyed', () => {
    const key = SealedSecret.seal(fakeBytes(32), fakeBytes);
    key.destroy();

    expect(() => buildKeyImportData('signature', key)).toThrow('Secret destroyed');
  });
});
