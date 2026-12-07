import { faker } from '@faker-js/faker';
import { fakeVersion } from '#src/testing/faker.ts';
import { expect, describe, test as it } from 'vitest';
import { formatVersion, isVersionOlderThan } from '#src/shared/version/version.ts';

describe('isVersionOlderThan', () => {
  const minimum = fakeVersion();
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
    expect(isVersionOlderThan(version, minimum)).toBe(older);
  });
});

describe('formatVersion', () => {
  it('formats major.minor.patch', () => {
    const version = { major: faker.number.int(99), minor: faker.number.int(99), patch: faker.number.int(99) };
    expect(formatVersion(version)).toBe(`${version.major}.${version.minor}.${version.patch}`);
  });
});
