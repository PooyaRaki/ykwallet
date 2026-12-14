import { expect, describe, test as it } from 'vitest';
import { fakePin, fakeBytes } from '#src/testing/faker.ts';
import { parseKdfDo } from '#src/core/openpgp/card-data.ts';
import type { KdfParameters } from '#src/core/openpgp/openpgp.types.ts';
import { createKdfDo, derivePinVerifier } from '#src/core/openpgp/kdf.ts';
import { DEFAULT_USER_PIN, DEFAULT_ADMIN_PIN, MAX_KDF_ITERATION_OCTETS } from '#src/core/openpgp/openpgp.constants.ts';

// Expected digests were computed once with an independent implementation (Python hashlib):
//   unit = salt + pin; data = (unit * n)[:max(count, len(unit))]; hashlib.new(h, data).hexdigest()
const salt = Buffer.from('0102030405060708', 'hex');
const pin = Buffer.from('123456', 'utf8');

/**
 * Builds iterated-salted S2K parameters for the test PIN salt.
 *
 * @param {'sha256' | 'sha512'} hashAlgorithm - The S2K hash.
 * @param {number} iterationCount - Octets to hash.
 *
 * @returns {KdfParameters} The KDF parameters.
 */
function s2k(
  hashAlgorithm: 'sha256' | 'sha512',
  iterationCount: number,
): Extract<KdfParameters, { kind: 'iterated-salted-s2k' }> {
  return { kind: 'iterated-salted-s2k', hashAlgorithm, iterationCount, pw1Salt: salt, pw3Salt: undefined };
}

/**
 * Lists the tags of a flat sequence of single-byte-tag, short-length TLVs.
 *
 * @param {Buffer} encoded - The TLV sequence.
 *
 * @returns {number[]} Each element's tag, in order.
 */
function topLevelTags(encoded: Buffer): number[] {
  const tags: number[] = [];
  let offset = 0;
  while (offset < encoded.length) {
    tags.push(encoded.readUInt8(offset));
    offset += 2 + encoded.readUInt8(offset + 1);
  }
  return tags;
}

describe('derivePinVerifier', () => {
  it('returns a copy of the PIN when KDF is off', () => {
    const typed = fakePin();
    const randomPin = Buffer.from(typed, 'utf8');
    const verifier = derivePinVerifier(randomPin, { kind: 'none' });
    expect(verifier).toStrictEqual(randomPin);
    verifier.fill(0);
    expect(randomPin.toString('utf8')).toBe(typed);
  });

  it.each([
    { hash: 'sha256', count: 10, expected: '1ae0f104 3e1492a1 acffc231 9de52fa4 713cf4bf d7123563 345550f0 da8eee9a' },
    { hash: 'sha256', count: 20, expected: '55afbadc a2968df8 494c1f80 aa85cb18 996a4217 e33b206b 0ec65319 e329ad3f' },
    {
      hash: 'sha256',
      count: 65_536,
      expected: '11d50ae2 dcc9cf90 35684691 92fee943 69203b01 0e9671b2 7738ad80 bd800cca',
    },
    {
      hash: 'sha256',
      count: 200_003,
      expected: '34144074 49d658d6 233247dd a2815668 f161dfca e79cb194 921576cb aa7c4138',
    },
    {
      hash: 'sha512',
      count: 65_536,
      expected:
        'e1208484 b4b89829 e5008524 87ec2c41 e0177550 dbcaa9e3 a1e530c5 779a8a38 78a2454d f3810389 60897ac5 2a878d11 6c01ee38 de7167ec 0139dd28 ff07a7aa',
    },
    {
      hash: 'sha512',
      count: 0x78_00_00,
      expected:
        '4142dc26 0ee2141f bffb2d53 23e32db0 c50b761d 1b71ede7 12da355f 8d3fb44d 5b803e86 d2afc7a5 0524fa45 d5747f0d d40b525c 13e5cdfc 002ff8db 21108019',
    },
  ] as const)('matches hashlib for $hash with count $count', ({ hash, count, expected }) => {
    expect(derivePinVerifier(pin, s2k(hash, count))).toStrictEqual(Buffer.from(expected.replaceAll(' ', ''), 'hex'));
  });

  it('does not modify the PIN or the salt', () => {
    derivePinVerifier(pin, s2k('sha256', 65_536));
    expect(pin.toString('utf8')).toBe('123456');
    expect(salt.toString('hex')).toBe('0102030405060708');
  });

  it('refuses an iteration count above the cap itself, before hashing', () => {
    expect(() => derivePinVerifier(pin, s2k('sha256', MAX_KDF_ITERATION_OCTETS + 1))).toThrow(
      'KDF iteration count too large',
    );
  });
});

describe('derivePinVerifier for the admin PIN', () => {
  const randomPin = Buffer.from(fakePin(), 'utf8');

  it('uses the PW3 salt when the KDF-DO has one', () => {
    const pw3Salt = fakeBytes(8);
    const kdf: KdfParameters = { ...s2k('sha256', 20), pw3Salt };
    const expected = derivePinVerifier(randomPin, { ...s2k('sha256', 20), pw1Salt: pw3Salt });
    expect(derivePinVerifier(randomPin, kdf, 'admin')).toStrictEqual(expected);
  });

  it('falls back to the PW1 salt without a PW3 salt', () => {
    expect(derivePinVerifier(randomPin, s2k('sha256', 20), 'admin')).toStrictEqual(
      derivePinVerifier(randomPin, s2k('sha256', 20)),
    );
  });
});

describe('createKdfDo', () => {
  it('encodes parameters that parse back to the same KDF', () => {
    const { kdf, encoded } = createKdfDo(fakeBytes);
    expect(parseKdfDo(encoded)).toStrictEqual(kdf);
  });

  it('writes the tags in order with the initial hashes of the default PINs', () => {
    const { kdf, encoded } = createKdfDo(fakeBytes);
    const userHash = derivePinVerifier(Buffer.from(DEFAULT_USER_PIN), kdf);
    const adminHash = derivePinVerifier(Buffer.from(DEFAULT_ADMIN_PIN), kdf, 'admin');
    expect(topLevelTags(encoded)).toStrictEqual([0x81, 0x82, 0x83, 0x84, 0x85, 0x86, 0x87, 0x88]);
    expect(encoded.subarray(0, 12).toString('hex')).toBe('810103820108830400780000');
    expect(encoded.subarray(-68).toString('hex')).toBe(
      `8720${userHash.toString('hex')}8820${adminHash.toString('hex')}`,
    );
  });
});
