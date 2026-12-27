import { join } from 'node:path';
import { faker } from '@faker-js/faker';
import { randomBytes } from 'node:crypto';
import { fakeSerial } from '#src/testing/faker.ts';
import { configText } from '#src/core/config/config-loader.ts';
import type { RunFakes } from '#src/testing/run-fakes.types.ts';
import { createConfigModule } from '#src/core/config/config.module.ts';
import { CONFIG_KEY_BYTES } from '#src/core/config/config.constants.ts';
import { FakeConfigKeySlot } from '#src/testing/fake-config-key-slot.ts';
import { encryptedConfigFileSchema } from '#src/core/config/config.schemas.ts';
import { openConfig, sealConfig, configDigest } from '#src/core/config/config-envelope.ts';
import { decodeConfigKeyRecord, encodeConfigKeyRecord } from '#src/core/config/config-key-record.ts';
import type { FakeConfig, BoundConfig, FakeConfigOptions } from '#src/testing/fake-services.types.ts';
import type {
  AppConfig,
  ConfigFiles,
  ConfigState,
  ConfigChange,
  ConfigModule,
  ConfigKeySlot,
} from '#src/core/config/config.types.ts';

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
 * @param {Partial<Pick<FakeConfigKeySlot, 'serial'>>} card - The card's serial (default: random).
 *
 * @returns {{ text: string; slot: FakeConfigKeySlot }} The file's text and the card.
 */
function sealSettings(
  settings: unknown,
  card: Partial<Pick<FakeConfigKeySlot, 'serial'>>,
): { text: string; slot: FakeConfigKeySlot } {
  const serial = card.serial ?? fakeSerial();
  const key = randomBytes(CONFIG_KEY_BYTES);
  const text = configText(sealConfig(Buffer.from(JSON.stringify(settings), 'utf8'), key, serial, randomBytes));
  const record = encodeConfigKeyRecord({ key, digest: configDigest(text) });
  return { text, slot: new FakeConfigKeySlot({ serial }, record) };
}

/**
 * Decrypts a configuration file with the key its card holds.
 *
 * @param {string | undefined} text - The encrypted file.
 * @param {FakeConfigKeySlot} slot - The card.
 *
 * @returns {unknown} The settings; `undefined` without a file.
 */
function openSettings(text: string | undefined, slot: FakeConfigKeySlot): unknown {
  if (text === undefined) {
    return undefined;
  }
  const { key } = decodeConfigKeyRecord(slot.held(), 'the fake configuration');
  return JSON.parse(openConfig(encryptedConfigFileSchema.parse(JSON.parse(text)), key).toString('utf8'));
}

/**
 * A file system in memory.
 *
 * @param {Map<string, string>} contents - The files, by path; written files land here.
 * @param {{ reads: number; renames: number; removals: number }} [failures] - How many coming reads, renames and
 * removals fail; each failure counts it down.
 *
 * @returns {ConfigFiles} Reads and writes the files; folders always exist.
 */
export function fakeConfigFiles(
  contents: Map<string, string>,
  failures = { reads: 0, renames: 0, removals: 0 },
): ConfigFiles {
  return {
    readText: (path: string): Promise<string> => {
      if (failures.reads > 0) {
        failures.reads -= 1;
        return Promise.reject(new Error(`EIO: read ${path}`));
      }
      const text = contents.get(path);
      return text === undefined ? Promise.reject(fileNotFound(path)) : Promise.resolve(text);
    },
    writeText: (path: string, text: string): Promise<void> => {
      contents.set(path, text);
      return Promise.resolve();
    },
    makeDirectory: (): Promise<void> => Promise.resolve(),
    remove: (path: string): Promise<void> => {
      if (failures.removals > 0) {
        failures.removals -= 1;
        return Promise.reject(new Error(`EIO: rm ${path}`));
      }
      contents.delete(path);
      return Promise.resolve();
    },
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
  const card = options.serial === undefined ? {} : { serial: options.serial };
  const sealed = options.config === undefined ? undefined : sealSettings(options.config, card);
  const slot = sealed?.slot ?? new FakeConfigKeySlot(card);
  const configPath = join(homeDirectory, '.config', 'ykwallet', `config-${slot.serial}.json`);
  const first = options.text ?? sealed?.text;
  const contents = new Map<string, string>(first === undefined ? [] : [[configPath, first]]);
  const failures = { reads: 0, renames: 0, removals: 0 };
  return {
    sources: { environment: options.environment ?? {}, homeDirectory, files: fakeConfigFiles(contents, failures) },
    configPath,
    slot,
    text: (): string | undefined => contents.get(configPath),
    settings: (): unknown => openSettings(contents.get(configPath), slot),
    textAt: (path: string): string | undefined => contents.get(path),
    setText: (path: string, text: string): void => {
      contents.set(path, text);
    },
    failNextRead: (): void => {
      failures.reads += 1;
    },
    failNextRename: (): void => {
      failures.renames += 1;
    },
    failNextRemoval: (): void => {
      failures.removals += 1;
    },
  };
}

/**
 * The configuration module the app builds, over fake sources, with the unlocked card already given.
 *
 * @param {FakeConfig} files - The configuration (see {@link fakeConfig}).
 * @param {ConfigKeySlot} [slot] - The card; by default the one that holds the file's key.
 *
 * @returns {BoundConfig} The module; it can stand in for a `ConfigModule` whatever card a command unlocked.
 */
export function boundConfig(files: FakeConfig, slot: ConfigKeySlot = files.slot): BoundConfig {
  const config = createConfigModule(files.sources, randomBytes);
  return {
    load: (): Promise<AppConfig> => config.load(slot),
    update: (change: ConfigChange): Promise<AppConfig> => config.update(change, slot),
    setApiKey: (apiKey: string): Promise<void> => config.setApiKey(apiKey, slot),
    state: (serial?: string): Promise<ConfigState> => config.state(serial ?? slot.serial),
    remove: (serial?: string): Promise<ConfigState> => config.remove(serial ?? slot.serial),
    destroy: config.destroy,
  };
}

/**
 * The configuration module of one faked command run: the app's own over the run's sources, kept with the run's cards,
 * or else one over the run's settings, whose key is on a card of its own.
 *
 * @param {RunFakes} fakes - The run's configuration, or its sources.
 *
 * @returns {ConfigModule} The module.
 */
export function runConfigModule(fakes: RunFakes): ConfigModule {
  return fakes.configSources === undefined
    ? boundConfig(fakeConfig(fakes.config))
    : createConfigModule(fakes.configSources, randomBytes);
}
