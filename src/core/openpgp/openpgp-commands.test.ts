import { hexBytes } from '#src/testing/hex-bytes.ts';
import { expect, describe, test as it } from 'vitest';
import { answering } from '#src/testing/fake-transmits.ts';
import { fakePin, fakeBytes } from '#src/testing/faker.ts';
import { resultOrError } from '#src/testing/result-or-error.ts';
import type { KdfParameters } from '#src/core/openpgp/openpgp.types.ts';
import {
  getData,
  readPublicKey,
  selectOpenPgp,
  verifyUserPin,
  verifySigningPin,
  internalAuthenticate,
  computeDigitalSignature,
} from '#src/core/openpgp/openpgp-commands.ts';

const point =
  '04 0832944c 5e70446e e843315f 523239a4 26c80f61 c2866da8 2d8c6269 eb537453 ' +
  'b47b310e 30eb7def 3addd6c8 078a5a29 2ffe44e6 0a8d2bfd 6402f428 86a26c8e';
/** The PIN of the S2K vector below; the other tests use a random one. */
const vectorPin = Buffer.from('123456', 'utf8');
const pin = Buffer.from(fakePin(), 'utf8');
const s2k: KdfParameters = {
  kind: 'iterated-salted-s2k',
  hashAlgorithm: 'sha256',
  iterationCount: 10,
  pw1Salt: hexBytes('01 02 03 04 05 06 07 08'),
  pw3Salt: undefined,
};

describe('selectOpenPgp', () => {
  it('selects the OpenPGP AID', async () => {
    const { transmit, copies } = answering('90 00');
    await selectOpenPgp(transmit);
    expect(copies[0]).toStrictEqual(hexBytes('00 A4 04 00 06 D2 76 00 01 24 01'));
  });
});

describe('readPublicKey', () => {
  it('reads and validates the signature key point', async () => {
    const { transmit, copies } = answering(`7F 49 43 86 41 ${point} 90 00`);
    expect(await readPublicKey(transmit, 'signature')).toStrictEqual(hexBytes(point));
    expect(copies[0]).toStrictEqual(hexBytes('00 47 81 00 02 B6 00 00'));
  });

  it('reads the authentication key with CRT A4 00', async () => {
    const { transmit, copies } = answering(`7F 49 43 86 41 ${point} 90 00`);
    expect(await readPublicKey(transmit, 'authentication')).toStrictEqual(hexBytes(point));
    expect(copies[0]).toStrictEqual(hexBytes('00 47 81 00 02 A4 00 00'));
  });

  it('rejects a point that is not on secp256k1', async () => {
    const { transmit } = answering(`86 41 04 ${'00'.repeat(64)} 90 00`);
    await expect(readPublicKey(transmit, 'signature')).rejects.toThrow('not on secp256k1');
  });
});

describe('getData', () => {
  it('names the tag in upper-case hex when the card rejects the read', async () => {
    const { transmit, copies } = answering('6A 88');
    await expect(getData(transmit, 0x4f)).rejects.toThrow('GET DATA 4F');
    expect(copies[0]).toStrictEqual(hexBytes('00 CA 00 4F 00'));
  });
});

describe('verifySigningPin', () => {
  it('sends the raw PIN when KDF is off and zeroes the APDU afterwards', async () => {
    const { transmit, live, copies } = answering('90 00');
    const typed = pin.toString('utf8');
    await verifySigningPin(transmit, pin, { kind: 'none' });
    expect(copies[0]).toStrictEqual(Buffer.concat([hexBytes('00 20 00 81'), Buffer.from([pin.length]), pin]));
    expect(live[0]?.every((byte) => byte === 0)).toBe(true);
    expect(pin.toString('utf8')).toBe(typed);
  });

  it('sends the S2K digest when KDF is on (vector from Python hashlib)', async () => {
    const { transmit, live, copies } = answering('90 00');
    await verifySigningPin(transmit, vectorPin, s2k);
    expect(copies[0]).toStrictEqual(
      hexBytes('00 20 00 81 20 1ae0f104 3e1492a1 acffc231 9de52fa4 713cf4bf d7123563 345550f0 da8eee9a'),
    );
    expect(live[0]?.every((byte) => byte === 0)).toBe(true);
  });

  it('zeroes the APDU when the PIN is wrong', async () => {
    const { transmit, live } = answering('63 C2');
    await expect(verifySigningPin(transmit, pin, { kind: 'none' })).rejects.toThrow('2 tries left');
    expect(live[0]?.every((byte) => byte === 0)).toBe(true);
  });

  it('checks the raw PIN length (6–127 bytes) before the KDF, without transmitting', async () => {
    const { transmit, live } = answering('90 00');
    await expect(verifySigningPin(transmit, Buffer.from(fakePin().slice(0, 5)), s2k)).rejects.toThrow('Invalid PIN');
    await expect(verifySigningPin(transmit, Buffer.alloc(128, 0x31), s2k)).rejects.toThrow('Invalid PIN');
    expect(live).toHaveLength(0);
  });

  it('never puts the PIN in the error message', async () => {
    const { transmit } = answering('63 C0');
    const error = await resultOrError(verifySigningPin(transmit, pin, { kind: 'none' }));
    expect(String(error)).not.toContain(pin.toString('utf8'));
  });
});

describe('computeDigitalSignature', () => {
  const signature = fakeBytes(64).toString('hex');

  it('sends PSO:CDS with the digest and returns r‖s', async () => {
    const { transmit, copies } = answering(`${signature} 90 00`);
    const digest = fakeBytes(32);
    expect(await computeDigitalSignature(transmit, digest)).toStrictEqual(hexBytes(signature));
    expect(copies[0]).toStrictEqual(Buffer.concat([hexBytes('00 2A 9E 9A 20'), digest, hexBytes('00')]));
  });

  it('rejects a digest that is not 32 bytes', async () => {
    const { transmit } = answering(`${signature} 90 00`);
    await expect(computeDigitalSignature(transmit, Buffer.alloc(31))).rejects.toThrow('Invalid digest');
  });
});

describe('verifyUserPin', () => {
  it('verifies PW1 in mode 82 and zeroes the APDU', async () => {
    const { transmit, live, copies } = answering('90 00');
    await verifyUserPin(transmit, pin, { kind: 'none' });
    expect(copies[0]).toStrictEqual(Buffer.concat([hexBytes('00 20 00 82'), Buffer.from([pin.length]), pin]));
    expect(live[0]?.every((byte) => byte === 0)).toBe(true);
  });

  it('reports the tries left when the PIN is wrong', async () => {
    const { transmit } = answering('63 C1');
    await expect(verifyUserPin(transmit, pin, { kind: 'none' })).rejects.toThrow('1 tries left');
  });

  it('checks the PIN length before transmitting', async () => {
    const { transmit, live } = answering('90 00');
    await expect(verifyUserPin(transmit, Buffer.from(fakePin().slice(0, 5)), s2k)).rejects.toThrow('Invalid PIN');
    expect(live).toHaveLength(0);
  });
});

describe('internalAuthenticate', () => {
  const signature = fakeBytes(64).toString('hex');

  it('sends INTERNAL AUTHENTICATE with the digest and returns r‖s', async () => {
    const { transmit, copies } = answering(`${signature} 90 00`);
    const digest = fakeBytes(32);
    expect(await internalAuthenticate(transmit, digest)).toStrictEqual(hexBytes(signature));
    expect(copies[0]).toStrictEqual(Buffer.concat([hexBytes('00 88 00 00 20'), digest, hexBytes('00')]));
  });

  it('refuses a digest that is not 32 bytes', async () => {
    const { transmit, copies } = answering(`${signature} 90 00`);
    await expect(internalAuthenticate(transmit, fakeBytes(31))).rejects.toThrow('Invalid digest');
    expect(copies).toHaveLength(0);
  });

  it('refuses a signature that is not 64 bytes', async () => {
    const { transmit } = answering(`${fakeBytes(63).toString('hex')} 90 00`);
    await expect(internalAuthenticate(transmit, fakeBytes(32))).rejects.toThrow();
  });
});
