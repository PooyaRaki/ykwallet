import { fakeVersion } from '#src/testing/faker.ts';
import { hexBytes } from '#src/testing/hex-bytes.ts';
import { expect, describe, test as it } from 'vitest';
import { parseFirmwareVersion } from '#src/core/card/firmware.ts';

describe('parseFirmwareVersion', () => {
  it('reads major.minor.patch', () => {
    const version = fakeVersion();
    const bytes = Buffer.from([version.major, version.minor, version.patch]);
    expect(parseFirmwareVersion(bytes)).toEqual(version);
  });

  it('rejects anything but 3 bytes', () => {
    expect(() => parseFirmwareVersion(hexBytes('05 07'))).toThrow('Invalid firmware version');
    expect(() => parseFirmwareVersion(hexBytes('05 07 02 00'))).toThrow('Invalid firmware version');
  });
});
