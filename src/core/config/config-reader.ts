// Reading a card's configuration: its file, decrypted with the key on the card, or the defaults.
import { parseWith } from '#src/shared/validation/validation.ts';
import { openProtected } from '#src/core/config/config-encrypted.ts';
import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import { DEFAULT_SETTINGS } from '#src/core/config/config.constants.ts';
import { protectedSettingsSchema } from '#src/core/config/config.schemas.ts';
import { readConfigDisk, readConfigContent } from '#src/core/config/config-loader.ts';
import type {
  AppConfig,
  ConfigDisk,
  ConfigState,
  ConfigKeySlot,
  EncryptedDisk,
  ConfigSettings,
  EncryptedConfigIo,
  ProtectedSettings,
  ConfigDependencies,
} from '#src/core/config/config.types.ts';

/**
 * What the encrypted-file helpers need from the dependencies.
 *
 * @param {ConfigDependencies} deps - The sources and the randomness.
 * @param {string} path - The configuration file.
 *
 * @returns {EncryptedConfigIo} The file system, the path and the randomness.
 */
export function ioOf(deps: ConfigDependencies, path: string): EncryptedConfigIo {
  return { files: deps.sources.files, path, random: deps.random };
}

/**
 * The settings only, without the API key next to them.
 *
 * @param {ConfigSettings} settings - Protected settings.
 *
 * @returns {ConfigSettings} The services and the Bitcoin section, nothing else.
 */
export function settingsOf(settings: ConfigSettings): ConfigSettings {
  const { txServices, queueService, bitcoin } = settings;
  return { txServices, queueService, bitcoin };
}

/**
 * The configuration a command gets.
 *
 * @param {ConfigDisk} disk - The environment and the path.
 * @param {ProtectedSettings} settings - The decrypted settings, or the defaults when there is no file.
 *
 * @returns {AppConfig} The configuration; `YKWALLET_API_KEY` wins over the stored key.
 */
export function appConfig(disk: ConfigDisk, settings: ProtectedSettings): AppConfig {
  return { ...settingsOf(settings), path: disk.path, apiKey: disk.environment.apiKey ?? settings.apiKey };
}

/**
 * The encrypted file on the disk. A plain one is refused: whoever can write to the folder could put it there, and
 * nothing tells it from the person's own.
 *
 * @param {ConfigDisk} disk - What was read.
 *
 * @returns {EncryptedDisk | undefined} The encrypted file; `undefined` when there is no file.
 * @throws {Error} `CONFIG_MESSAGES.configPlain` if the file is plain.
 */
export function encryptedDisk(disk: ConfigDisk): EncryptedDisk | undefined {
  const { content } = disk;
  if (content.kind === 'plain') {
    throw new Error(CONFIG_MESSAGES.configPlain(disk.path));
  }
  return content.kind === 'none' ? undefined : { ...disk, content };
}

/**
 * Decrypts a card's file, keeping the settings sealed for the run.
 *
 * @param {ConfigDependencies} deps - The sources, the randomness and the cache.
 * @param {EncryptedDisk} disk - The file, as read now.
 * @param {ConfigKeySlot} slot - DO 0103 of the unlocked card.
 *
 * @returns {Promise<ProtectedSettings>} Its settings.
 * @throws {Error} If the card holds no key, the file is not the latest or does not decrypt, or its content is invalid.
 */
export async function decryptSettings(
  deps: ConfigDependencies,
  disk: EncryptedDisk,
  slot: ConfigKeySlot,
): Promise<ProtectedSettings> {
  const json = await openProtected(ioOf(deps, disk.path), disk.content.text, slot);
  try {
    const settings = parseWith(
      protectedSettingsSchema,
      JSON.parse(json.toString('utf8')),
      CONFIG_MESSAGES.configContext,
    );
    deps.cache.store(slot.serial, json);
    return settings;
  } finally {
    json.fill(0);
  }
}

/**
 * Loads a card's configuration. The file is decrypted once per run, then read from the sealed copy. Without a file the
 * defaults hold.
 *
 * @param {ConfigDependencies} deps - The sources, the randomness and the cache.
 * @param {ConfigKeySlot} slot - DO 0103 of the unlocked card.
 *
 * @returns {Promise<AppConfig>} The validated configuration.
 * @throws {Error} If the environment or the file is invalid, the file is plain, or the card's key does not match it.
 */
export async function loadConfiguration(deps: ConfigDependencies, slot: ConfigKeySlot): Promise<AppConfig> {
  const read = await readConfigDisk(deps.sources, slot.serial);
  const disk = encryptedDisk(read);
  if (disk === undefined) {
    return appConfig(read, { ...DEFAULT_SETTINGS, apiKey: undefined });
  }
  return appConfig(disk, deps.cache.read(slot.serial) ?? (await decryptSettings(deps, disk, slot)));
}

/**
 * Tells what is on the disk for a card, without the card. It never fails: setup must not be blocked by a file it does
 * not read, so one that is plain or does not parse is only `refused` here, and the command that loads it reports why.
 *
 * @param {ConfigDependencies} deps - The sources.
 * @param {string} serial - Serial of the card.
 *
 * @returns {Promise<ConfigState>} `none`, `refused` or `encrypted`.
 */
export async function configurationState(deps: ConfigDependencies, serial: string): Promise<ConfigState> {
  try {
    const { kind } = await readConfigContent(deps.sources, serial);
    return { kind: kind === 'plain' ? 'refused' : kind };
  } catch {
    return { kind: 'refused' };
  }
}
