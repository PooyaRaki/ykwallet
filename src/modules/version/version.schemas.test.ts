import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { packageVersionSchema } from '#src/modules/version/version.schemas.ts';

describe('packageVersionSchema', () => {
  it('returns the version of a package.json', () => {
    const version = faker.system.semver();
    expect(packageVersionSchema.parse({ name: faker.lorem.word(), version })).toBe(version);
  });

  it('accepts a pre-release version', () => {
    const version = `${faker.system.semver()}-${faker.lorem.word()}.${faker.number.int({ max: 9 })}`;
    expect(packageVersionSchema.parse({ version })).toBe(version);
  });

  it.each([{}, { version: 1 }, { version: '' }, { version: '1.2' }, null])('rejects %j', (packageJson) => {
    expect(() => packageVersionSchema.parse(packageJson)).toThrow();
  });
});
