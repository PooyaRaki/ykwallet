import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { fakeVersion, fakePackageJson } from '#src/testing/faker.ts';
import { packageVersion } from '#src/modules/version/version.service.ts';

describe('packageVersion', () => {
  it('returns the version of a package.json', () => {
    const packageJson = fakePackageJson(fakeVersion());
    expect(packageVersion(packageJson)).toBe(packageJson.version);
  });

  it('keeps the pre-release part', () => {
    const version = `${faker.system.semver()}-${faker.lorem.word()}.${faker.number.int({ max: 9 })}`;
    expect(packageVersion({ ...fakePackageJson(fakeVersion()), version })).toBe(version);
  });

  it.each(['', '1.2'])('rejects %j', (version) => {
    expect(() => packageVersion({ ...fakePackageJson(fakeVersion()), version })).toThrow();
  });
});
