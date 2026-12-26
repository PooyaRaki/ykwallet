// Saving a card's configuration: every save writes it encrypted under a new key, and nothing writes it plain.
import { parseWith } from '#src/shared/validation/validation.ts';
import { readConfigDisk } from '#src/core/config/config-loader.ts';
import { sealProtected } from '#src/core/config/config-encrypted.ts';
import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import { DEFAULT_SETTINGS } from '#src/core/config/config.constants.ts';
import { ioOf, appConfig, settingsOf, encryptedDisk, decryptSettings } from '#src/core/config/config-reader.ts';
import { apiKeySchema, configSettingsSchema, protectedSettingsSchema } from '#src/core/config/config.schemas.ts';
import type {
  AppConfig,
  ConfigChange,
  ConfigKeySlot,
  ProtectedSettings,
  ConfigDependencies,
} from '#src/core/config/config.types.ts';

/**
 * Asks before the first save of a configuration replaces a key the card already holds.
 *
 * @param {ConfigKeySlot} slot - DO 0103 of the unlocked card.
 *
 * @throws {Error} `CONFIG_MESSAGES.configEncryptAborted` if the person keeps the existing key.
 */
async function confirmNewKey(slot: ConfigKeySlot): Promise<void> {
  const existing = await slot.read();
  const isEmpty = existing.length === 0;
  existing.fill(0);
  if (!(isEmpty || (await slot.confirmReplace()))) {
    throw new Error(CONFIG_MESSAGES.configEncryptAborted);
  }
}

/**
 * Writes settings encrypted under a new key, and keeps them for the rest of the run.
 *
 * @param {ConfigDependencies} deps - The sources, the randomness and the cache.
 * @param {string} path - The configuration file.
 * @param {ProtectedSettings} settings - The checked settings.
 * @param {ConfigKeySlot} slot - DO 0103 of the unlocked card.
 *
 * @throws {Error} If the file or the card cannot be written.
 */
async function writeSettings(
  deps: ConfigDependencies,
  path: string,
  settings: ProtectedSettings,
  slot: ConfigKeySlot,
): Promise<void> {
  const json = await sealProtected(ioOf(deps, path), slot, settings);
  try {
    deps.cache.store(slot.serial, json);
  } finally {
    json.fill(0);
  }
}

/**
 * Changes a card's settings, or saves its first ones over the defaults when there is no file, under a new key. The file
 * is decrypted as it is now, not taken from the run's copy.
 *
 * @param {ConfigDependencies} deps - The sources, the randomness and the cache.
 * @param {(settings: ProtectedSettings) => ProtectedSettings} change - Gives the new settings.
 * @param {ConfigKeySlot} slot - DO 0103 of the unlocked card.
 *
 * @returns {Promise<AppConfig>} The configuration after the change.
 * @throws {Error} If the file is plain, the settings are invalid, the card's key does not match the file, or the person
 * keeps a key already on the card.
 */
async function saveChange(
  deps: ConfigDependencies,
  change: (settings: ProtectedSettings) => ProtectedSettings,
  slot: ConfigKeySlot,
): Promise<AppConfig> {
  const read = await readConfigDisk(deps.sources, slot.serial);
  const disk = encryptedDisk(read);
  const current =
    disk === undefined ? { ...DEFAULT_SETTINGS, apiKey: undefined } : await decryptSettings(deps, disk, slot);
  const changed = parseWith(protectedSettingsSchema, change(current), CONFIG_MESSAGES.configContext);
  if (disk === undefined) {
    await confirmNewKey(slot);
  }
  await writeSettings(deps, read.path, changed, slot);
  return appConfig(read, changed);
}

/**
 * Changes a card's settings and saves them encrypted.
 *
 * @param {ConfigDependencies} deps - The sources, the randomness and the cache.
 * @param {ConfigChange} change - Gives the new settings from the current ones.
 * @param {ConfigKeySlot} slot - DO 0103 of the unlocked card.
 *
 * @returns {Promise<AppConfig>} The configuration after the change.
 * @throws {Error} If the current or the changed configuration is invalid, or it cannot be written.
 */
export async function updateConfiguration(
  deps: ConfigDependencies,
  change: ConfigChange,
  slot: ConfigKeySlot,
): Promise<AppConfig> {
  return await saveChange(
    deps,
    (current) => ({
      ...parseWith(configSettingsSchema, change(settingsOf(current)), CONFIG_MESSAGES.configContext),
      apiKey: current.apiKey,
    }),
    slot,
  );
}

/**
 * Stores the API key in a card's configuration.
 *
 * @param {ConfigDependencies} deps - The sources, the randomness and the cache.
 * @param {string} apiKey - The key as typed.
 * @param {ConfigKeySlot} slot - DO 0103 of the unlocked card.
 *
 * @throws {Error} If the key is malformed, the file is plain, or the card's key does not match it.
 */
export async function storeApiKey(deps: ConfigDependencies, apiKey: string, slot: ConfigKeySlot): Promise<void> {
  const valid = parseWith(apiKeySchema, apiKey, CONFIG_MESSAGES.apiKeyContext);
  await saveChange(deps, (current) => ({ ...current, apiKey: valid }), slot);
}
