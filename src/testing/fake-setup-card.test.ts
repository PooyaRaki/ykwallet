import { publicKeyToAddress } from 'viem/accounts';
import { hexBytes } from '#src/testing/hex-bytes.ts';
import { expect, describe, test as it } from 'vitest';
import { bufferToHex } from '#src/shared/encoding/hex.ts';
import { fakeSetupCard } from '#src/testing/fake-setup-card.ts';
import { readSlotIdentity } from '#src/device/yubikey-discovery.ts';
import { fakeBytes, fakeNewPin, fakePublicKey } from '#src/testing/faker.ts';
import { createKdfDo, derivePinVerifier } from '#src/protocol/openpgp/kdf.ts';
import { DEFAULT_ADMIN_PIN } from '#src/protocol/openpgp/openpgp.constants.ts';

/**
 * Encodes a short APDU with command data.
 *
 * @param {string} header - CLA INS P1 P2 as spaced hex.
 * @param {Buffer} data - The command data.
 *
 * @returns {Buffer} `header ‖ Lc ‖ data`.
 */
function apdu(header: string, data: Buffer): Buffer {
  return Buffer.concat([hexBytes(header), Buffer.from([data.length]), data]);
}

describe('fakeSetupCard', () => {
  it('reads as an empty slot by default', async () => {
    const { address } = await readSlotIdentity(fakeSetupCard().transmit);
    expect(address).toBeUndefined();
  });

  it('reads the key it holds', async () => {
    const publicKey = fakePublicKey();
    const { address } = await readSlotIdentity(fakeSetupCard({ publicKey }).transmit);
    expect(address).toBe(publicKeyToAddress(bufferToHex(publicKey)));
  });

  it('refuses an APDU that is not on the setup allowlist', async () => {
    const card = fakeSetupCard();
    await expect(card.transmit(apdu('00 20 00 81', fakeBytes(6)))).rejects.toThrow('APDU not allowed');
    expect(card.headers).toEqual([]);
  });

  it('refuses an allowed command it does not model', async () => {
    const card = fakeSetupCard();
    const verify = apdu('00 20 00 83', card.adminPin);
    expect(await card.transmit(verify)).toEqual(hexBytes('90 00'));
    await expect(card.transmit(hexBytes('00 C0 00 00 00'))).rejects.toThrow('unexpected 00C00000');
  });

  it('refuses a write before the admin PIN is verified', async () => {
    const card = fakeSetupCard();
    expect(await card.transmit(apdu('00 DA 00 C7', fakeBytes(20)))).toEqual(hexBytes('69 82'));
  });

  it('refuses a key import before the secp256k1 attributes are written', async () => {
    const card = fakeSetupCard();
    await card.transmit(apdu('00 20 00 83', card.adminPin));
    expect(await card.transmit(apdu('00 DB 3F FF', fakeBytes(44)))).toEqual(hexBytes('6A 80'));
  });

  it('refuses a key generation before the secp256k1 attributes are written', async () => {
    const card = fakeSetupCard();
    await card.transmit(apdu('00 20 00 83', card.adminPin));
    expect(await card.transmit(apdu('00 47 80 00', hexBytes('B6 00')))).toEqual(hexBytes('6A 80'));
  });

  it('refuses every VERIFY once the admin PIN is blocked', async () => {
    const card = fakeSetupCard({ adminPinTries: 0 });
    expect(await card.transmit(apdu('00 20 00 83', card.adminPin))).toEqual(hexBytes('69 83'));
  });
});

describe('fakeSetupCard with a KDF-DO', () => {
  it('starts with the factory admin PIN, hashed, when a KDF-DO is given', async () => {
    const { kdf, encoded } = createKdfDo(fakeBytes);
    const card = fakeSetupCard({ kdfDo: encoded });
    expect(card.adminPin).toEqual(Buffer.from(DEFAULT_ADMIN_PIN));
    const verifier = derivePinVerifier(card.adminPin, kdf, 'admin');
    expect(await card.transmit(apdu('00 20 00 83', verifier))).toEqual(hexBytes('90 00'));
  });

  it('starts with the given admin PIN, hashed, when a KDF-DO and an admin PIN are given', async () => {
    const { kdf, encoded } = createKdfDo(fakeBytes);
    const adminPin = Buffer.from(fakeNewPin('admin'));
    const card = fakeSetupCard({ kdfDo: encoded, adminPin });
    expect(card.adminPin).toEqual(adminPin);
    const verifier = derivePinVerifier(adminPin, kdf, 'admin');
    expect(await card.transmit(apdu('00 20 00 83', verifier))).toEqual(hexBytes('90 00'));
  });

  it('refuses to start with a KDF-DO that has no initial PIN hashes', () => {
    expect(() => fakeSetupCard({ kdfDo: hexBytes('81 01 00') })).toThrow('initial PIN hashes');
  });
});
