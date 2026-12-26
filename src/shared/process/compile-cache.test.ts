import { join } from 'node:path';
import { faker } from '@faker-js/faker';
import { vi, expect, describe, test as it } from 'vitest';
import { startCompileCache } from '#src/shared/process/compile-cache.ts';

/**
 * An absolute path of a folder that does not exist.
 *
 * @returns {string} The path.
 */
function fakeFolder(): string {
  return join('/', faker.string.alpha(8), faker.string.alpha(8));
}

/**
 * Starts the cache with fakes that record the folder created and the folder handed to Node.
 *
 * @param {Readonly<Record<string, string | undefined>>} environment - The environment.
 * @param {string} homeDirectory - The home directory.
 *
 * @returns {Promise<readonly string[]>} The steps taken, in order.
 */
async function stepsOf(
  environment: Readonly<Record<string, string | undefined>>,
  homeDirectory: string,
): Promise<readonly string[]> {
  const steps: string[] = [];
  await startCompileCache({
    environment,
    homeDirectory,
    makePrivateFolder: (path: string): Promise<void> => {
      steps.push(`create ${path}`);
      return Promise.resolve();
    },
    enable: (path: string): void => {
      steps.push(`enable ${path}`);
    },
  });
  return steps;
}

describe('startCompileCache', () => {
  it('creates its own folder in ~/.cache before it hands it to Node', async () => {
    const home = fakeFolder();
    const folder = join(home, '.cache', 'ykwallet');
    expect(await stepsOf({}, home)).toStrictEqual([`create ${folder}`, `enable ${folder}`]);
  });

  it('uses XDG_CACHE_HOME when it is an absolute path', async () => {
    const cacheHome = fakeFolder();
    const folder = join(cacheHome, 'ykwallet');
    expect(await stepsOf({ XDG_CACHE_HOME: cacheHome }, fakeFolder())).toStrictEqual([
      `create ${folder}`,
      `enable ${folder}`,
    ]);
  });

  it.each(['', 'relative/cache'])('ignores XDG_CACHE_HOME %j', async (cacheHome) => {
    const home = fakeFolder();
    const folder = join(home, '.cache', 'ykwallet');
    expect(await stepsOf({ XDG_CACHE_HOME: cacheHome }, home)).toStrictEqual([`create ${folder}`, `enable ${folder}`]);
  });

  it('runs without a cache when its folder cannot be created', async () => {
    const enable = vi.fn<(path: string) => void>();
    const makePrivateFolder = vi.fn<() => Promise<void>>().mockRejectedValue(new Error(faker.lorem.sentence()));
    await startCompileCache({ environment: {}, homeDirectory: fakeFolder(), makePrivateFolder, enable });
    expect(enable).not.toHaveBeenCalled();
  });
});
