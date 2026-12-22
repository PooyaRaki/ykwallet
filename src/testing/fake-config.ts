import { join } from 'node:path';
import { faker } from '@faker-js/faker';
import { randomBytes } from 'node:crypto';
import { fakeSerial } from '#src/testing/faker.ts';
import { configText } from '#src/core/config/config-loader.ts';
import type { RunFakes } from '#src/testing/run-fakes.types.ts';
import { createConfigModule } from '#src/core/config/config.module.ts';
import { CONFIG_KEY_BYTES } from '#src/core/config/config.constants.ts';
import type { PromptContext } from '#src/core/terminal/terminal.types.ts';
import { FakeConfigKeyStore } from '#src/testing/fake-config-key-store.ts';
import { encryptedConfigFileSchema } from '#src/core/config/config.schemas.ts';
import type { FakeConfig, FakeConfigOptions } from '#src/testing/fake-services.types.ts';
import { openConfig, sealConfig, configDigest } from '#src/core/config/config-envelope.ts';
import type { ConfigFiles, ConfigModule, ConfigKeyStore } from '#src/core/config/config.types.ts';
import { decodeConfigKeyRecord, encodeConfigKeyRecord } from '#src/core/config/config-key-record.ts';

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
 * Encrypts settings as `ykwallet` does, on a fake card that already holds the key.
 *
 * @param {unknown} settings - The settings, valid or not.
 * @param {Partial<Pick<FakeConfigKeyStore, 'serial'>>} card - The card's serial (default: random).
 *
 * @returns {{ text: string; store: FakeConfigKeyStore }} The file's text and the card.
 */
function sealSettings(
  settings: unknown,
  card: Partial<Pick<FakeConfigKeyStore, 'serial'>>,
): { text: string; store: FakeConfigKeyStore } {
  const serial = card.serial ?? fakeSerial();
  const key = randomBytes(CONFIG_KEY_BYTES);
  const text = configText(sealConfig(Buffer.from(JSON.stringify(settings), 'utf8'), key, serial, randomBytes));
  const record = encodeConfigKeyRecord({ key, digest: configDigest(text) });
  return { text, store: new FakeConfigKeyStore({ serial }, record) };
}

/**
 * Decrypts a configuration file with the key its card holds.
 *
 * @param {string | undefined} text - The encrypted file.
 * @param {FakeConfigKeyStore} store - The card.
 *
 * @returns {unknown} The settings; `undefined` without a file.
 */
function openSettings(text: string | undefined, store: FakeConfigKeyStore): unknown {
  if (text === undefined) {
    return undefined;
  }
  const { key } = decodeConfigKeyRecord(store.held());
  return JSON.parse(openConfig(encryptedConfigFileSchema.parse(JSON.parse(text)), key).toString('utf8'));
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
 * Fake configuration sources: a configuration file in a random home directory, kept in memory, and the card that
 * holds its key.
 *
 * @param {FakeConfigOptions} [options] - The configuration and the environment.
 *
 * @returns {FakeConfig} The sources and the card to build the config module from, and the file to look at.
 */
export function fakeConfig(options: FakeConfigOptions = {}): FakeConfig {
  const homeDirectory = faker.system.directoryPath();
  const configPath = join(homeDirectory, '.config', 'ykwallet', 'config.json');
  const card = options.serial === undefined ? {} : { serial: options.serial };
  const sealed = options.config === undefined ? undefined : sealSettings(options.config, card);
  const store = sealed?.store ?? new FakeConfigKeyStore(card);
  const first = options.text ?? sealed?.text;
  const contents = new Map<string, string>(first === undefined ? [] : [[configPath, first]]);
  const failures = { renames: 0 };
  return {
    sources: { environment: options.environment ?? {}, homeDirectory, files: fakeConfigFiles(contents, failures) },
    configPath,
    store,
    text: (): string | undefined => contents.get(configPath),
    settings: (): unknown => openSettings(contents.get(configPath), store),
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
 * The configuration module the app builds, over fake sources and the fake card that holds their key.
 *
 * @param {FakeConfig} files - The configuration (see {@link fakeConfig}).
 *
 * @returns {ConfigModule<PromptContext>} The module, typed as the feature modules take it.
 */
export function fakeConfigModule(files: FakeConfig): ConfigModule<PromptContext> {
  return createConfigModule(files.sources, files.store, randomBytes);
}

/**
 * The configuration module of one faked command run: over the run's own sources read through the cards, as the app
 * does, or else over a configuration whose card needs no PIN.
 *
 * @param {RunFakes} fakes - The run's configuration, or its sources.
 * @param {ConfigKeyStore<PromptContext>} store - The key store over the run's cards.
 *
 * @returns {ConfigModule<PromptContext>} The module.
 */
export function runConfigModule(fakes: RunFakes, store: ConfigKeyStore<PromptContext>): ConfigModule<PromptContext> {
  return fakes.configSources === undefined
    ? fakeConfigModule(fakeConfig(fakes.config))
    : createConfigModule(fakes.configSources, store, randomBytes);
}
