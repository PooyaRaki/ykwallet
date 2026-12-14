import { faker } from '@faker-js/faker';
import { fakeVersion } from '#src/testing/faker.ts';
import { expect, describe, test as it } from 'vitest';
import { formatVersion } from '#src/shared/version/version.ts';
import { versionSchema } from '#src/shared/version/version.schemas.ts';

describe('versionSchema', () => {
  it('reads major.minor.patch', () => {
    const version = fakeVersion();
    expect(versionSchema.parse(formatVersion(version))).toStrictEqual(version);
  });

  it('drops a pre-release part', () => {
    const version = fakeVersion();
    expect(versionSchema.parse(`${formatVersion(version)}-${faker.lorem.word()}`)).toStrictEqual(version);
  });

  it.each(['', '26', '26.13', 'v26.13.1', '>=26.13.1', '26.13.1.0', '26.x.1'])('rejects %j', (text) => {
    expect(() => versionSchema.parse(text)).toThrow();
  });
});
