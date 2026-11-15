import { fakeBytes } from '#src/testing/faker.ts';
import { hexBytes } from '#src/testing/hex-bytes.ts';
// biome-ignore lint/performance/noNamespaceImport: spyOn needs the module object.
import * as kdfModule from '#src/protocol/openpgp/kdf.ts';
import { answering } from '#src/testing/recording-transmit.ts';
import { spyOn, expect, describe, test as it } from 'bun:test';
import { fakeSetupCard } from '#src/testing/fake-setup-card.ts';
import { derivePinVerifier } from '#src/protocol/openpgp/kdf.ts';
import { SealedSecret } from '#src/shared/secrets/sealed-secret.ts';
import { ApduStatusError } from '#src/protocol/apdu/apdu-response.ts';
// biome-ignore lint/performance/noNamespaceImport: spyOn needs the module object.
import * as keyImportModule from '#src/protocol/openpgp/key-import.ts';
import type { KdfParameters } from '#src/protocol/openpgp/card.types.ts';
import { DATA_OBJECT_TAG } from '#src/protocol/openpgp/card.constants.ts';
import { SECP256K1_ATTRIBUTES } from '#src/protocol/openpgp/openpgp.constants.ts';
import {
  putData,
  resetUserPin,
  changeAdminPin,
  verifyAdminPin,
  importSignatureKey,
  generateSignatureKey,
} from '#src/protocol/openpgp/openpgp-admin-commands.ts';

const none: KdfParameters = { kind: 'none' };

/**
 * Builds S2K parameters with random salts.
 *
 * @param {boolean} withPw3Salt - Whether the KDF-DO carries a PW3 salt.
 *
 * @returns {KdfParameters} Parameters with a small iteration count.
 */
function s2k(withPw3Salt: boolean): KdfParameters {
  return {
    kind: 'iterated-salted-s2k',
    hashAlgorithm: 'sha256',
    iterationCount: 100,
    pw1Salt: fakeBytes(8),
    pw3Salt: withPw3Salt ? fakeBytes(8) : undefined,
  };
}

describe('verifyAdminPin', () => {
  it('sends VERIFY for PW3 and zeroes the APDU', async () => {
    const { transmit, live, copies } = answering('90 00');
    const pin = fakeBytes(8);
    await verifyAdminPin(transmit, pin, none);
    expect(copies[0]).toEqual(Buffer.concat([hexBytes('00 20 00 83 08'), pin]));
    expect(live[0]?.every((byte) => byte === 0)).toBe(true);
  });

  it.each([true, false])('sends the S2K of the PW3 salt, or the PW1 salt without one (pw3 salt: %p)', async (has) => {
    const { transmit, copies } = answering('90 00');
    const kdf = s2k(has);
    const pin = fakeBytes(8);
    await verifyAdminPin(transmit, pin, kdf);
    expect(copies[0]?.subarray(5)).toEqual(derivePinVerifier(pin, kdf, 'admin'));
  });

  it('refuses a 7-byte PIN before transmitting', async () => {
    const { transmit, copies } = answering('90 00');
    await expect(verifyAdminPin(transmit, fakeBytes(7), none)).rejects.toThrow('Admin PIN must be 8');
    expect(copies).toHaveLength(0);
  });

  it('reports the tries left and never the PIN', async () => {
    const { transmit } = answering('63 C2');
    const pin = fakeBytes(8);
    const error = await verifyAdminPin(transmit, pin, none).catch((caught: unknown) => caught);
    expect(String(error)).toContain('2 tries');
    expect(String(error)).not.toContain(pin.toString('hex'));
  });
});

describe('putData', () => {
  it('sends DA 00 tag with the data', async () => {
    const { transmit, copies } = answering('90 00');
    const data = fakeBytes(4);
    await putData(transmit, 0xd6, data, 'Touch policy');
    expect(copies[0]).toEqual(Buffer.concat([hexBytes('00 DA 00 D6 04'), data]));
  });
});

describe('importSignatureKey', () => {
  it('sends DB 3F FF with the key import data and zeroes the APDU', async () => {
    const { transmit, live, copies } = answering('90 00');
    const keyBytes = fakeBytes(32);
    await importSignatureKey(transmit, SealedSecret.seal(Buffer.from(keyBytes), fakeBytes));
    expect(copies[0]?.subarray(0, 5)).toEqual(hexBytes('00 DB 3F FF 2C'));
    expect(copies[0]?.subarray(-32)).toEqual(keyBytes);
    expect(live[0]?.every((byte) => byte === 0)).toBe(true);
  });

  it('zeroes the plaintext import data it built', async () => {
    // biome-ignore lint/security/noSecrets: a function name, not a secret.
    const spy = spyOn(keyImportModule, 'buildKeyImportData');
    try {
      await importSignatureKey(answering('90 00').transmit, SealedSecret.seal(fakeBytes(32), fakeBytes));
      const built = spy.mock.results[0]?.value;
      if (!Buffer.isBuffer(built)) {
        throw new Error('the key import data is not a buffer');
      }
      expect(built.every((byte) => byte === 0)).toBe(true);
    } finally {
      spy.mockRestore();
    }
  });
});

describe('resetUserPin', () => {
  it('sends RESET RETRY COUNTER with the verifier and zeroes the APDU', async () => {
    const { transmit, live, copies } = answering('90 00');
    const kdf = s2k(true);
    const pin = fakeBytes(6);
    await resetUserPin(transmit, pin, kdf);
    expect(copies[0]).toEqual(Buffer.concat([hexBytes('00 2C 02 81 20'), derivePinVerifier(pin, kdf)]));
    expect(live[0]?.every((byte) => byte === 0)).toBe(true);
  });

  it('refuses a 5-byte PIN before transmitting', async () => {
    const { transmit, copies } = answering('90 00');
    await expect(resetUserPin(transmit, fakeBytes(5), none)).rejects.toThrow('PIN must be 6');
    expect(copies).toHaveLength(0);
  });
});

describe('changeAdminPin', () => {
  it('sends CHANGE REFERENCE DATA with old and new verifiers and zeroes the APDU', async () => {
    const { transmit, live, copies } = answering('90 00');
    const kdf = s2k(true);
    const oldPin = fakeBytes(8);
    const newPin = fakeBytes(9);
    await changeAdminPin(transmit, oldPin, newPin, kdf);
    expect(copies[0]).toEqual(
      Buffer.concat([
        hexBytes('00 24 00 83 40'),
        derivePinVerifier(oldPin, kdf, 'admin'),
        derivePinVerifier(newPin, kdf, 'admin'),
      ]),
    );
    expect(live[0]?.every((byte) => byte === 0)).toBe(true);
  });

  it('validates both PINs before deriving anything from the old one', async () => {
    const spy = spyOn(kdfModule, 'derivePinVerifier');
    try {
      await expect(changeAdminPin(answering('90 00').transmit, fakeBytes(8), fakeBytes(7), none)).rejects.toThrow();
      expect(spy).not.toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
  });

  it('refuses a short new PIN before transmitting', async () => {
    const { transmit, copies } = answering('90 00');
    await expect(changeAdminPin(transmit, fakeBytes(8), fakeBytes(7), none)).rejects.toThrow('Admin PIN must be 8');
    expect(copies).toHaveLength(0);
  });
});

describe('generateSignatureKey', () => {
  it('returns the key the card generated', async () => {
    const card = fakeSetupCard();
    await verifyAdminPin(card.transmit, card.adminPin, none);
    await putData(card.transmit, DATA_OBJECT_TAG.SIGNATURE_ATTRIBUTES, SECP256K1_ATTRIBUTES, 'key attributes');
    const publicKey = await generateSignatureKey(card.transmit);
    expect(publicKey).toEqual(card.state.publicKey ?? Buffer.alloc(0));
    expect(publicKey).toHaveLength(65);
    expect(publicKey.at(0)).toBe(0x04);
  });

  it('is refused before the admin PIN is verified', async () => {
    const card = fakeSetupCard();
    const error = await generateSignatureKey(card.transmit).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApduStatusError);
    expect(error).toHaveProperty('statusWord', 0x69_82);
  });
});
