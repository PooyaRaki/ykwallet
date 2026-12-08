import { faker } from '@faker-js/faker';
import { fakeVersion } from '#src/testing/faker.ts';
import { expect, describe, test as it } from 'vitest';
import { formatVersion } from '#src/shared/version/version.ts';
import { minimumNodeSchema, packageVersionSchema } from '#src/cli/cli.schemas.ts';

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

describe('minimumNodeSchema', () => {
  it('reads the version after >= in engines.node', () => {
    const version = fakeVersion();
    expect(minimumNodeSchema.parse({ engines: { node: `>=${formatVersion(version)}` } })).toEqual(version);
  });

  it.each([
    {},
    { engines: {} },
    { engines: { node: '26.13.1' } },
    { engines: { node: '^26.13.1' } },
    { engines: { node: '>=26' } },
  ])('rejects %j', (packageJson) => {
    expect(() => minimumNodeSchema.parse(packageJson)).toThrow();
  });
});
