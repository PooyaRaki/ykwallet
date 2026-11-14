import { describe, expect, test as it } from 'bun:test';
import { MAX_KDF_ITERATION_OCTETS } from './card.constants.ts';
import { parseFirmwareVersion, parseKdfDo, parsePwStatus, parseSerial, parseTouchPolicy } from './card-data.ts';

function hex(value: string): Buffer {
  return Buffer.from(value.replaceAll(' ', ''), 'hex');
}

describe('parseSerial', () => {
  it('reads bytes 10..13 of the AID as upper-case hex', () => {
    expect(parseSerial(hex('D2 76 00 01 24 01 03 04 00 06 1a 2b 3c 4d 00 00'))).toBe('1A2B3C4D');
  });

  it('rejects a wrong length or prefix', () => {
    expect(() => parseSerial(hex('D2 76 00 01 24 01 03 04 00 06 1a 2b 3c 4d 00'))).toThrow('Invalid AID');
    expect(() => parseSerial(hex('D2 76 00 01 24 02 03 04 00 06 1a 2b 3c 4d 00 00'))).toThrow('Invalid AID');
  });
});

describe('parseFirmwareVersion', () => {
  it('reads major.minor.patch', () => {
    expect(parseFirmwareVersion(hex('05 07 02'))).toEqual({ major: 5, minor: 7, patch: 2 });
  });

  it('rejects anything but 3 bytes', () => {
    expect(() => parseFirmwareVersion(hex('05 07'))).toThrow('Invalid firmware version');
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
    expect(parseTouchPolicy(hex(data))).toBe(policy);
  });

  it('returns unknown when the DO could not be read', () => {
    expect(parseTouchPolicy(undefined)).toBe('unknown');
  });
});

describe('PW status parsing', () => {
  it('reads the PW1 validity (byte 0) and the PW1 retry counter (byte 4)', () => {
    expect(parsePwStatus(hex('00 7F 7F 7F 03 00 03'))).toEqual({
      pinValidForMultipleSignatures: false,
      pinTriesLeft: 3,
    });
    expect(parsePwStatus(hex('01 7F 7F 7F 01 02 00'))).toEqual({
      pinValidForMultipleSignatures: true,
      pinTriesLeft: 1,
    });
    expect(parsePwStatus(hex('00 7F 7F 7F 00 00 03')).pinTriesLeft).toBe(0);
  });

  it.each([
    ['empty', ''],
    ['an unexpected first byte', '02 7F 7F 7F 03 00 03'],
    ['too short for the retry counters', '00 7F 7F 7F 03 00'],
    ['too long', '00 7F 7F 7F 03 00 03 00'],
  ])('rejects a value that is %s', (_name, value) => {
    expect(() => parsePwStatus(hex(value))).toThrow('Invalid PW status');
  });
});

describe('parseKdfDo', () => {
  it('treats an absent, empty or 81 01 00 KDF-DO as none', () => {
    expect(parseKdfDo(undefined)).toEqual({ kind: 'none' });
    expect(parseKdfDo(hex(''))).toEqual({ kind: 'none' });
    expect(parseKdfDo(hex('81 01 00'))).toEqual({ kind: 'none' });
  });

  it('parses iterated-salted S2K with SHA-256', () => {
    const kdfDo = hex(
      '81 01 03 82 01 08 83 04 00 78 00 00 84 08 01 02 03 04 05 06 07 08 85 08 AA AA AA AA AA AA AA AA',
    );
    expect(parseKdfDo(kdfDo)).toEqual({
      kind: 'iterated-salted-s2k',
      hashAlgorithm: 'sha256',
      iterationCount: 0x78_00_00,
      pw1Salt: hex('01 02 03 04 05 06 07 08'),
    });
  });

  it('parses SHA-512 and copies the salt', () => {
    const kdfDo = hex('81 01 03 82 01 0A 83 04 00 00 10 00 84 08 01 02 03 04 05 06 07 08');
    const kdf = parseKdfDo(kdfDo);
    kdfDo.fill(0);
    expect(kdf).toEqual({
      kind: 'iterated-salted-s2k',
      hashAlgorithm: 'sha512',
      iterationCount: 0x10_00,
      pw1Salt: hex('01 02 03 04 05 06 07 08'),
    });
  });

  it('accepts an iteration count of exactly the cap', () => {
    const kdfDo = hex('81 01 03 82 01 08 83 04 10 00 00 00 84 08 01 02 03 04 05 06 07 08');
    expect(parseKdfDo(kdfDo)).toMatchObject({ iterationCount: MAX_KDF_ITERATION_OCTETS });
  });

  it('rejects an iteration count above the cap', () => {
    const kdfDo = hex('81 01 03 82 01 08 83 04 10 00 00 01 84 08 01 02 03 04 05 06 07 08');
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
    expect(() => parseKdfDo(hex(data))).toThrow('unsupported KDF');
  });
});

describe('parseKdfDo tags', () => {
  it('accepts the other KDF-DO tags of the specification (85 to 88)', () => {
    const kdfDo = hex(
      '81 01 03 82 01 08 83 04 00 00 10 00 84 08 01 02 03 04 05 06 07 08 ' +
        '85 01 AA 86 01 BB 87 02 CC CC 88 02 DD DD',
    );
    expect(parseKdfDo(kdfDo)).toMatchObject({ kind: 'iterated-salted-s2k', iterationCount: 0x10_00 });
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
      parseKdfDo(hex(data));
    } catch (caught) {
      error = caught;
    }
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain('unsupported KDF');
    expect(((error as Error).cause as Error).message).toBe(cause);
  });
});
