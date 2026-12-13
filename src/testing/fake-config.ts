import { join } from 'node:path';
import { faker } from '@faker-js/faker';
import type { ConfigFiles } from '#src/core/config/config.types.ts';
import type { FakeConfig, FakeConfigOptions } from '#src/testing/fake-services.types.ts';

/**
 * An error as `node:fs` rejects with for a missing file.
 *
 * @param {string} path - The missing file.
 *
 * @returns {Error} An error whose `code` is `ENOENT`.
 */
function fileNotFound(path: string): Error {
  return Object.assign(new Error(`ENOENT: no such file or directory, open '${path}'`), { code: 'ENOENT' });
}

/**
 * A file system in memory, holding at most the configuration file.
 *
 * @param {Map<string, string>} contents - The files, by path; written files land here.
 *
 * @returns {ConfigFiles} Reads and writes the files; folders always exist.
 */
function fakeConfigFiles(contents: Map<string, string>): ConfigFiles {
  return {
    readText: (path: string): Promise<string> => {
      const text = contents.get(path);
      return text === undefined ? Promise.reject(fileNotFound(path)) : Promise.resolve(text);
    },
    writeText: (path: string, text: string): Promise<void> => {
      contents.set(path, text);
      return Promise.resolve();
    },
    makeDirectory: (): Promise<void> => Promise.resolve(),
  };
}

/**
 * Fake configuration sources: a configuration file in a random home directory, kept in memory.
 *
 * @param {FakeConfigOptions} [options] - The configuration and the environment.
 *
 * @returns {FakeConfig} The sources to build the config module from, the configuration path, and its current text.
 */
export function fakeConfig(options: FakeConfigOptions = {}): FakeConfig {
  const homeDirectory = faker.system.directoryPath();
  const configPath = join(homeDirectory, '.config', 'ykwallet', 'config.json');
  const { config } = options;
  const contents = new Map<string, string>();
  if (config !== undefined) {
    contents.set(configPath, typeof config === 'string' ? config : JSON.stringify(config));
  }
  const sources = { environment: options.environment ?? {}, homeDirectory, files: fakeConfigFiles(contents) };
  return { sources, configPath, text: (): string | undefined => contents.get(configPath) };
}
