import { join } from 'node:path';
import { faker } from '@faker-js/faker';
import { randomBytes } from 'node:crypto';
import type { RunFakes } from '#src/testing/run-fakes.types.ts';
import { createConfigModule } from '#src/core/config/config.module.ts';
import type { PromptContext } from '#src/core/terminal/terminal.types.ts';
import { FakeConfigKeyStore } from '#src/testing/fake-config-key-store.ts';
import type { FakeConfig, FakeConfigOptions, FakeEncryptedConfig } from '#src/testing/fake-services.types.ts';
import type { ConfigFiles, ConfigModule, ConfigSources, ConfigKeyStore } from '#src/core/config/config.types.ts';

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
 * A file system in memory.
 *
 * @param {Map<string, string>} contents - The files, by path; written files land here.
 * @param {{ renames: number }} [failures] - How many coming renames fail; each failure counts it down.
 *
 * @returns {ConfigFiles} Reads and writes the files; folders always exist.
 */
export function fakeConfigFiles(contents: Map<string, string>, failures = { renames: 0 }): ConfigFiles {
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
    rename: (from: string, to: string): Promise<void> => {
      const text = contents.get(from);
      if (failures.renames > 0) {
        failures.renames -= 1;
        return Promise.reject(new Error(`EIO: rename ${from}`));
      }
      if (text === undefined) {
        return Promise.reject(fileNotFound(from));
      }
      contents.delete(from);
      contents.set(to, text);
      return Promise.resolve();
    },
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
  const failures = { renames: 0 };
  const sources = { environment: options.environment ?? {}, homeDirectory, files: fakeConfigFiles(contents, failures) };
  return {
    sources,
    configPath,
    text: (): string | undefined => contents.get(configPath),
    textAt: (path: string): string | undefined => contents.get(path),
    setText: (path: string, text: string): void => {
      contents.set(path, text);
    },
    failNextRename: (): void => {
      failures.renames += 1;
    },
  };
}

/**
 * The configuration module the app builds, over fake sources and a fake card: enough for a plain configuration, which
 * never touches the card.
 *
 * @param {ConfigSources} sources - Where the configuration comes from (see {@link fakeConfig}).
 *
 * @returns {ConfigModule<PromptContext>} The module, typed as the feature modules take it.
 */
export function fakeConfigModule(sources: ConfigSources): ConfigModule<PromptContext> {
  return createConfigModule(sources, new FakeConfigKeyStore<PromptContext>(), randomBytes);
}

/**
 * The configuration module of one faked command run: over the run's own sources read through the cards, as the app
 * does, or else over a plain configuration.
 *
 * @param {RunFakes} fakes - The run's configuration, or its sources.
 * @param {ConfigKeyStore<PromptContext>} store - The key store over the run's cards.
 *
 * @returns {ConfigModule<PromptContext>} The module.
 */
export function runConfigModule(fakes: RunFakes, store: ConfigKeyStore<PromptContext>): ConfigModule<PromptContext> {
  return fakes.configSources === undefined
    ? fakeConfigModule(fakeConfig(fakes.config).sources)
    : createConfigModule(fakes.configSources, store, randomBytes);
}

/**
 * An encrypted configuration whose key belongs on the card with `serial`: put `record` in that fake card's DO 0103.
 *
 * @param {string} serial - The card that holds the key.
 * @param {FakeConfigOptions} [options] - The settings to encrypt (default: none).
 *
 * @returns {Promise<FakeEncryptedConfig>} The fake sources, now holding the encrypted file, and the card's record.
 */
export async function fakeEncryptedConfig(serial: string, options?: FakeConfigOptions): Promise<FakeEncryptedConfig> {
  const files = fakeConfig(options);
  const store = new FakeConfigKeyStore({ serial });
  await createConfigModule(files.sources, store, randomBytes).encrypt();
  return { ...files, record: store.held() };
}
