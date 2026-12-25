import { faker } from '@faker-js/faker';
import { asError } from '#src/testing/as-error.ts';
import { hexBytes } from '#src/testing/hex-bytes.ts';
import { expect, describe, test as it } from 'vitest';
import { fakeBytes, fakeSerial } from '#src/testing/faker.ts';
import { MAX_KDF_ITERATION_OCTETS } from '#src/core/openpgp/openpgp.constants.ts';
import { applicationRelatedData, applicationRelatedContent } from '#src/testing/application-related-data.ts';
import {
  parseKdfDo,
  parseSerial,
  parsePwStatus,
  parseTouchPolicy,
  parseSlotFingerprint,
} from '#src/core/openpgp/card-data.ts';

describe('parseSerial', () => {
  it('reads bytes 10..13 of the AID as upper-case hex', () => {
    const serial = fakeSerial();
    expect(parseSerial(hexBytes(`D2 76 00 01 24 01 03 04 00 06 ${serial.toLowerCase()} 00 00`))).toBe(serial);
  });

  it('rejects a wrong length or prefix', () => {
    expect(() => parseSerial(hexBytes('D2 76 00 01 24 01 03 04 00 06 1a 2b 3c 4d 00'))).toThrow('Invalid AID');
    expect(() => parseSerial(hexBytes('D2 76 00 01 24 02 03 04 00 06 1a 2b 3c 4d 00 00'))).toThrow('Invalid AID');
  });
});

describe('parseTouchPolicy', () => {
  it.each([
    ['00 20', 'off'],
    ['01 20', 'on'],
    ['02 20', 'fixed'],
    ['03 20', 'cached'],
    ['04', 'cached-fixed'],
    ['05 20', 'unknown'],
    ['FF', 'unknown'],
    ['', 'unknown'],
  ] as const)('maps "%s" to %s', (data, policy) => {
    expect(parseTouchPolicy(hexBytes(data))).toBe(policy);
  });

  it('returns unknown when the DO could not be read', () => {
    expect(parseTouchPolicy(undefined)).toBe('unknown');
  });
});

describe('PW status parsing', () => {
  it('reads the PW1 validity (byte 0) and the retry counters (bytes 4 to 6)', () => {
    expect(parsePwStatus(hexBytes('00 7F 7F 7F 03 00 03'))).toStrictEqual({
      pinValidForMultipleSignatures: false,
      pinTriesLeft: 3,
      resettingCodeTriesLeft: 0,
      adminPinTriesLeft: 3,
    });
    expect(parsePwStatus(hexBytes('01 7F 7F 7F 01 02 00'))).toStrictEqual({
      pinValidForMultipleSignatures: true,
      pinTriesLeft: 1,
      resettingCodeTriesLeft: 2,
      adminPinTriesLeft: 0,
    });
    expect(parsePwStatus(hexBytes('00 7F 7F 7F 00 00 03')).pinTriesLeft).toBe(0);
  });

  it('reads the PW3 retry counter (byte 6)', () => {
    const adminTries = faker.number.int({ min: 0, max: 3 });
    const status = hexBytes(`00 7F 7F 7F 03 00 ${adminTries.toString(16).padStart(2, '0')}`);
    expect(parsePwStatus(status).adminPinTriesLeft).toBe(adminTries);
  });

  it.each([
    ['empty', ''],
    ['an unexpected first byte', '02 7F 7F 7F 03 00 03'],
    ['too short for the retry counters', '00 7F 7F 7F 03 00'],
    ['too long', '00 7F 7F 7F 03 00 03 00'],
  ])('rejects a value that is %s', (_name, value) => {
    expect(() => parsePwStatus(hexBytes(value))).toThrow('Invalid PW status');
  });
});

describe('parseSlotFingerprint', () => {
  const fingerprints = fakeBytes(60);
  const c5 = Buffer.concat([hexBytes('C5 3C'), fingerprints]);
  const discretionary = Buffer.concat([hexBytes('73 3E'), c5]);
  const wrapped = Buffer.concat([hexBytes('6E 40'), discretionary]);

  it.each([
    ['without the 6E wrapper', discretionary],
    ['with the 6E wrapper', wrapped],
  ])('returns the first 20 bytes of C5 %s', (_name, data) => {
    expect(parseSlotFingerprint(data, 'signature')).toStrictEqual(fingerprints.subarray(0, 20));
  });

  it.each([
    ['the whole 6E object (6E 82 LL LL)', applicationRelatedData(fingerprints)],
    ['the 6E content', applicationRelatedContent(fingerprints)],
  ])('reads a real YubiKey 5 layout (4F, 5F 52, 7F 74, then 73) from %s', (_name, data) => {
    expect(parseSlotFingerprint(data, 'signature')).toStrictEqual(fingerprints.subarray(0, 20));
  });

  it('accepts a C5 longer than 60 bytes, as newer firmware may send, and takes its first 20', () => {
    const longer = fakeBytes(faker.number.int({ min: 61, max: 100 }));
    expect(parseSlotFingerprint(applicationRelatedData(longer), 'signature')).toStrictEqual(longer.subarray(0, 20));
  });

  it('reads the authentication fingerprint at offset 40', () => {
    expect(parseSlotFingerprint(applicationRelatedData(fingerprints), 'authentication')).toStrictEqual(
      fingerprints.subarray(40, 60),
    );
  });

  it('finds C5 after other data objects', () => {
    const other = Buffer.concat([hexBytes('C0 02'), fakeBytes(2), c5]);
    expect(parseSlotFingerprint(Buffer.concat([hexBytes('73 42'), other]), 'signature')).toStrictEqual(
      fingerprints.subarray(0, 20),
    );
  });
});

describe('parseSlotFingerprint with malformed data', () => {
  const fingerprints = fakeBytes(60);

  it('throws when 73 is missing', () => {
    expect(() => parseSlotFingerprint(Buffer.concat([hexBytes('4F 01'), fakeBytes(1)]), 'signature')).toThrow('(73)');
  });

  it('throws when C5 is missing', () => {
    expect(() => parseSlotFingerprint(Buffer.concat([hexBytes('73 03 C0 01'), fakeBytes(1)]), 'signature')).toThrow(
      '(C5)',
    );
  });

  it('throws when C5 is 59 bytes', () => {
    const short = Buffer.concat([hexBytes('73 3D C5 3B'), fingerprints.subarray(0, 59)]);
    expect(() => parseSlotFingerprint(short, 'authentication')).toThrow('(C5)');
  });

  it('throws when a multi-byte tag is cut off at the end', () => {
    expect(() =>
      parseSlotFingerprint(Buffer.concat([applicationRelatedContent(fingerprints), hexBytes('5F')]), 'signature'),
    ).toThrow('Truncated');
  });
});

describe('parseKdfDo', () => {
  it('treats an absent, empty or 81 01 00 KDF-DO as none', () => {
    expect(parseKdfDo(undefined)).toStrictEqual({ kind: 'none' });
    expect(parseKdfDo(hexBytes(''))).toStrictEqual({ kind: 'none' });
    expect(parseKdfDo(hexBytes('81 01 00'))).toStrictEqual({ kind: 'none' });
  });

  it('parses iterated-salted S2K with SHA-256', () => {
    const salt = fakeBytes(8);
    const kdfDo = hexBytes(
      `81 01 03 82 01 08 83 04 00 78 00 00 84 08 ${salt.toString('hex')} 85 08 ${fakeBytes(8).toString('hex')}`,
    );
    expect(parseKdfDo(kdfDo)).toStrictEqual({
      kind: 'iterated-salted-s2k',
      hashAlgorithm: 'sha256',
      iterationCount: 0x78_00_00,
      pw1Salt: salt,
      pw3Salt: undefined,
    });
  });

  it('parses SHA-512 and copies the salt', () => {
    const salt = fakeBytes(8);
    const kdfDo = hexBytes(`81 01 03 82 01 0A 83 04 00 00 10 00 84 08 ${salt.toString('hex')}`);
    const kdf = parseKdfDo(kdfDo);
    kdfDo.fill(0);
    expect(kdf).toStrictEqual({
      kind: 'iterated-salted-s2k',
      hashAlgorithm: 'sha512',
      iterationCount: 0x10_00,
      pw1Salt: salt,
      pw3Salt: undefined,
    });
  });

  it('accepts an iteration count of exactly the cap', () => {
    const kdfDo = hexBytes('81 01 03 82 01 08 83 04 10 00 00 00 84 08 01 02 03 04 05 06 07 08');
    expect(parseKdfDo(kdfDo)).toMatchObject({ iterationCount: MAX_KDF_ITERATION_OCTETS });
  });

  it('rejects an iteration count above the cap', () => {
    const kdfDo = hexBytes('81 01 03 82 01 08 83 04 10 00 00 01 84 08 01 02 03 04 05 06 07 08');
    expect(() => parseKdfDo(kdfDo)).toThrow('KDF iteration count too large');
  });

  it.each([
    ['an unknown algorithm', '81 01 01'],
    ['a missing algorithm', '82 01 08'],
    ['a long algorithm', '81 02 00 00'],
    ['an unknown hash', '81 01 03 82 01 09 83 04 00 01 00 00 84 08 01 02 03 04 05 06 07 08'],
    ['a missing hash', '81 01 03 83 04 00 01 00 00 84 08 01 02 03 04 05 06 07 08'],
    ['a short count', '81 01 03 82 01 08 83 03 01 00 00 84 08 01 02 03 04 05 06 07 08'],
    ['a missing salt', '81 01 03 82 01 08 83 04 00 01 00 00'],
    ['a short salt', '81 01 03 82 01 08 83 04 00 01 00 00 84 07 01 02 03 04 05 06 07'],
    ['malformed TLV', '81 05 03'],
  ])('throws unsupported KDF on %s', (_name, data) => {
    expect(() => parseKdfDo(hexBytes(data))).toThrow('unsupported KDF');
  });
});

describe('parseKdfDo tags', () => {
  it('returns the PW3 salt when tag 86 is present', () => {
    const [salt, adminSalt] = [fakeBytes(8), fakeBytes(8)];
    const kdfDo = hexBytes(
      `81 01 03 82 01 08 83 04 00 00 10 00 84 08 ${salt.toString('hex')} 86 08 ${adminSalt.toString('hex')}`,
    );
    expect(parseKdfDo(kdfDo)).toMatchObject({ pw1Salt: salt, pw3Salt: adminSalt });
  });

  it('accepts the other KDF-DO tags of the specification (85 to 88)', () => {
    const kdfDo = hexBytes(
      '81 01 03 82 01 08 83 04 00 00 10 00 84 08 01 02 03 04 05 06 07 08 ' +
        '85 01 AA 86 01 BB 87 02 CC CC 88 02 DD DD',
    );
    expect(parseKdfDo(kdfDo)).toMatchObject({
      kind: 'iterated-salted-s2k',
      iterationCount: 0x10_00,
      pw3Salt: hexBytes('BB'),
    });
  });

  it.each([
    ['a repeated algorithm tag', '81 01 00 81 01 00', 'KDF-DO repeats tag 81'],
    [
      'a repeated count tag',
      '81 01 03 82 01 08 83 04 00 00 10 00 83 04 00 00 20 00 84 08 01 02 03 04 05 06 07 08',
      'KDF-DO repeats tag 83',
    ],
    ['an unknown tag', '81 01 00 90 01 00', 'KDF-DO has unexpected tag 90'],
    ['tag 80', '80 01 00 81 01 00', 'KDF-DO has unexpected tag 80'],
    [
      'tag 89',
      '81 01 03 82 01 08 83 04 00 00 10 00 84 08 01 02 03 04 05 06 07 08 89 01 00',
      'KDF-DO has unexpected tag 89',
    ],
  ])('throws unsupported KDF on %s', (_name, data, cause) => {
    let error: unknown;
    try {
      parseKdfDo(hexBytes(data));
    } catch (error_) {
      error = error_;
    }
    expect(error).toBeInstanceOf(Error);
    expect(asError(error).message).toContain('unsupported KDF');
    expect(asError(asError(error).cause).message).toBe(cause);
  });
});
