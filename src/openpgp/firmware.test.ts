import { describe, expect, test as it } from 'bun:test';
import { formatFirmware, isFirmwareOlderThan } from './firmware.ts';

const minimum = { major: 5, minor: 2, patch: 0 };

describe('isFirmwareOlderThan', () => {
  it.each([
    [{ major: 4, minor: 9, patch: 9 }, true],
    [{ major: 5, minor: 1, patch: 9 }, true],
    [{ major: 5, minor: 2, patch: 0 }, false],
    [{ major: 5, minor: 2, patch: 1 }, false],
    [{ major: 6, minor: 0, patch: 0 }, false],
  ])('compares %o', (version, older) => {
    expect(isFirmwareOlderThan(version, minimum)).toBe(older);
  });

  it('compares patch versions', () => {
    expect(isFirmwareOlderThan({ major: 5, minor: 2, patch: 0 }, { major: 5, minor: 2, patch: 1 })).toBe(true);
  });
});

describe('formatFirmware', () => {
  it('formats major.minor.patch', () => {
    expect(formatFirmware({ major: 5, minor: 7, patch: 2 })).toBe('5.7.2');
  });
});
