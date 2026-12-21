import { fakeVersion } from '#src/testing/faker.ts';
import { expect, describe, test as it } from 'vitest';
import { formatVersion } from '#src/shared/version/version.ts';
import { minimumNodeSchema } from '#src/shared/version/node-engine.schemas.ts';

describe('minimumNodeSchema', () => {
  it('reads the version after >= in engines.node', () => {
    const version = fakeVersion();
    expect(minimumNodeSchema.parse({ engines: { node: `>=${formatVersion(version)}` } })).toStrictEqual(version);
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
