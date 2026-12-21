// Releases of ykwallet, and what the npm registry answers about them.
import { faker } from '@faker-js/faker';
import { fakeVersion } from '#src/testing/faker.ts';
import { formatVersion } from '#src/shared/version/version.ts';
import type { Release } from '#src/modules/update/update.types.ts';

/**
 * A random release, published some time in the past year.
 *
 * @param {Partial<Release>} [overrides] - Fields to replace.
 *
 * @returns {Release} The release.
 */
export function fakeRelease(overrides: Partial<Release> = {}): Release {
  return {
    version: formatVersion(fakeVersion()),
    publishedAt: faker.date.past().getTime(),
    minimumNode: fakeVersion(),
    ...overrides,
  };
}

/**
 * What the npm registry answers about the package: this release tagged `latest`, and an older one that names no
 * Node.js version, as the placeholder does.
 *
 * @param {Release} release - The latest release.
 *
 * @returns {string} The answer's JSON.
 */
export function fakeRegistryAnswer(release: Release): string {
  const node = `>=${formatVersion(release.minimumNode)}`;
  return JSON.stringify({
    name: 'ykwallet',
    'dist-tags': { latest: release.version },
    time: {
      created: faker.date.past().toISOString(),
      '0.0.0': faker.date.past().toISOString(),
      [release.version]: new Date(release.publishedAt).toISOString(),
    },
    versions: { '0.0.0': {}, [release.version]: { engines: { node } } },
  });
}
