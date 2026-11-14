import { describe, expect, test as it } from 'bun:test';
import { faker } from '@faker-js/faker';
import { formatFirmware, isFirmwareOlderThan, parseFirmwareVersion } from '#src/yubikey/firmware.ts';
import { hexBytes } from '#src/testing/hex-bytes.ts';
import { fakeFirmwareVersion } from '#src/testing/faker.ts';

describe('isFirmwareOlderThan', () => {
  const minimum = fakeFirmwareVersion();
  const { major, minor, patch } = minimum;

  it.each([
    ['an older major', { major: major - 1, minor: minor + 1, patch: patch + 1 }, true],
    ['an older minor', { major, minor: minor - 1, patch: patch + 1 }, true],
    ['an older patch', { major, minor, patch: patch - 1 }, true],
    ['the same version', { major, minor, patch }, false],
    ['a newer patch', { major, minor, patch: patch + 1 }, false],
    ['a newer minor', { major, minor: minor + 1, patch: 0 }, false],
    ['a newer major', { major: major + 1, minor: 0, patch: 0 }, false],
  ])('compares %s', (_name, version, older) => {
    expect(isFirmwareOlderThan(version, minimum)).toBe(older);
  });
});

describe('formatFirmware', () => {
  it('formats major.minor.patch', () => {
    const version = { major: faker.number.int(9), minor: faker.number.int(9), patch: faker.number.int(9) };
    expect(formatFirmware(version)).toBe(`${version.major}.${version.minor}.${version.patch}`);
  });
});

describe('parseFirmwareVersion', () => {
  it('reads major.minor.patch', () => {
    const version = fakeFirmwareVersion();
    const bytes = Buffer.from([version.major, version.minor, version.patch]);
    expect(parseFirmwareVersion(bytes)).toEqual(version);
  });

  it('rejects anything but 3 bytes', () => {
    expect(() => parseFirmwareVersion(hexBytes('05 07'))).toThrow('Invalid firmware version');
    expect(() => parseFirmwareVersion(hexBytes('05 07 02 00'))).toThrow('Invalid firmware version');
  });
});
