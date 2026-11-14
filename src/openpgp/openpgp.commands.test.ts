import { describe, expect, test as it } from 'bun:test';
import type { Transmit } from '#src/types/apdu.types.ts';
import type { KdfParameters } from '#src/types/card.types.ts';
import {
  computeDigitalSignature,
  getData,
  readSignaturePublicKey,
  selectOpenPgp,
  verifySigningPin,
} from '#src/openpgp/openpgp.commands.ts';
import { fakeBytes, fakePin } from '#src/testing/faker.ts';
import { hexBytes } from '#src/testing/hex-bytes.ts';

/** Records the APDUs passed to transmit: the live buffer and a copy taken at transmit time. */
interface Recorded {
  readonly transmit: Transmit;
  readonly live: Buffer[];
  readonly copies: Buffer[];
}

/**
 * Builds a transmit that answers every APDU with the same response.
 *
 * @param {string} response - The raw response, as spaced hex.
 *
 * @returns {Recorded} The transmit function, the APDUs it received, and copies taken on receipt.
 */
function answering(response: string): Recorded {
  const live: Buffer[] = [];
  const copies: Buffer[] = [];
  /**
   * Records the APDU (and a copy of it, to compare after zeroing) and answers.
   *
   * @param {Buffer} apdu - The command APDU.
   *
   * @returns {Promise<Buffer>} The fixed response.
   */
  const transmit: Transmit = (apdu) => {
    live.push(apdu);
    copies.push(Buffer.from(apdu));
    return Promise.resolve(hexBytes(response));
  };
  return { transmit, live, copies };
}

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
    expect(copies[0]).toEqual(hexBytes('00 A4 04 00 06 D2 76 00 01 24 01'));
  });
});

describe('readSignaturePublicKey', () => {
  it('reads and validates the signature key point', async () => {
    const { transmit, copies } = answering(`7F 49 43 86 41 ${point} 90 00`);
    expect(await readSignaturePublicKey(transmit)).toEqual(hexBytes(point));
    expect(copies[0]).toEqual(hexBytes('00 47 81 00 02 B6 00 00'));
  });

  it('rejects a point that is not on secp256k1', async () => {
    const { transmit } = answering(`86 41 04 ${'00'.repeat(64)} 90 00`);
    await expect(readSignaturePublicKey(transmit)).rejects.toThrow('not on secp256k1');
  });
});

describe('getData', () => {
  it('names the tag in upper-case hex when the card rejects the read', async () => {
    const { transmit, copies } = answering('6A 88');
    await expect(getData(transmit, 0x4f)).rejects.toThrow('GET DATA 4F');
    expect(copies[0]).toEqual(hexBytes('00 CA 00 4F 00'));
  });
});

describe('verifySigningPin', () => {
  it('sends the raw PIN when KDF is off and zeroes the APDU afterwards', async () => {
    const { transmit, live, copies } = answering('90 00');
    const typed = pin.toString('utf8');
    await verifySigningPin(transmit, pin, { kind: 'none' });
    expect(copies[0]).toEqual(Buffer.concat([hexBytes('00 20 00 81'), Buffer.from([pin.length]), pin]));
    expect(live[0]?.every((byte) => byte === 0)).toBe(true);
    expect(pin.toString('utf8')).toBe(typed);
  });

  it('sends the S2K digest when KDF is on (vector from Python hashlib)', async () => {
    const { transmit, live, copies } = answering('90 00');
    await verifySigningPin(transmit, vectorPin, s2k);
    expect(copies[0]).toEqual(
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
    const error = await verifySigningPin(transmit, pin, { kind: 'none' }).catch((caught: unknown) => caught);
    expect(String(error)).not.toContain(pin.toString('utf8'));
  });
});

describe('computeDigitalSignature', () => {
  const signature = fakeBytes(64).toString('hex');

  it('sends PSO:CDS with the digest and returns r‖s', async () => {
    const { transmit, copies } = answering(`${signature} 90 00`);
    const digest = fakeBytes(32);
    expect(await computeDigitalSignature(transmit, digest)).toEqual(hexBytes(signature));
    expect(copies[0]).toEqual(Buffer.concat([hexBytes('00 2A 9E 9A 20'), digest, hexBytes('00')]));
  });

  it('rejects a digest that is not 32 bytes', async () => {
    const { transmit } = answering(`${signature} 90 00`);
    await expect(computeDigitalSignature(transmit, Buffer.alloc(31))).rejects.toThrow('Invalid digest');
  });
});
