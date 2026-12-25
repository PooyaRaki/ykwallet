// Saving the configuration: every save writes it encrypted under a new key, and nothing writes it plain.
import { parseWith } from '#src/shared/validation/validation.ts';
import { readConfigDisk } from '#src/core/config/config-loader.ts';
import { sealProtected } from '#src/core/config/config-encrypted.ts';
import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import { DEFAULT_SETTINGS } from '#src/core/config/config.constants.ts';
import { ioOf, appConfig, settingsOf, decryptFresh, encryptedDisk } from '#src/core/config/config-reader.ts';
import { apiKeySchema, configSettingsSchema, protectedSettingsSchema } from '#src/core/config/config.schemas.ts';
import type {
  AppConfig,
  ConfigChange,
  ConfigKeySlot,
  EncryptedDisk,
  ProtectedSettings,
  ConfigDependencies,
} from '#src/core/config/config.types.ts';

/**
 * Saves the settings encrypted under a new key, and keeps them sealed for the rest of the run.
 *
 * @param {ConfigDependencies<Context>} deps - The sources, the randomness and the cache.
 * @param {string} path - The configuration file.
 * @param {ConfigKeySlot} slot - DO 0103 of the unlocked card.
 * @param {ProtectedSettings} settings - What to save.
 */
async function saveIn<Context>(
  deps: ConfigDependencies<Context>,
  path: string,
  slot: ConfigKeySlot,
  settings: ProtectedSettings,
): Promise<void> {
  const json = await sealProtected(ioOf(deps, path), slot, settings);
  try {
    deps.cache.store(json);
  } finally {
    json.fill(0);
  }
}

/**
 * Changes an encrypted configuration in one card session: decrypts the file as it is now (not the run's copy, so a
 * change another run saved meanwhile is kept), applies the change and saves under a new key.
 *
 * @param {ConfigDependencies<Context>} deps - The sources, the card, the randomness and the cache.
 * @param {EncryptedDisk} disk - The encrypted file as read before the session, for the card it names.
 * @param {(settings: ProtectedSettings) => ProtectedSettings} change - Gives the new settings.
 * @param {Context | undefined} context - The command's open interactive phase, if any.
 *
 * @returns {Promise<AppConfig>} The configuration after the change.
 * @throws {Error} If the card refuses or does not match the file, or the changed settings are invalid.
 */
async function changeProtected<Context>(
  deps: ConfigDependencies<Context>,
  disk: EncryptedDisk,
  change: (settings: ProtectedSettings) => ProtectedSettings,
  context: Context | undefined,
): Promise<AppConfig> {
  return await deps.keyStore.open(disk.content.file.encrypted.card, context, async (slot) => {
    const current = await decryptFresh(deps, slot);
    const changed = parseWith(protectedSettingsSchema, change(current.settings), CONFIG_MESSAGES.configContext);
    await saveIn(deps, current.disk.path, slot, changed);
    return appConfig(current.disk, changed);
  });
}

/**
 * Encrypts settings with a new key on a card the person picks, asking before it replaces a key that card already
 * holds.
 *
 * @param {ConfigDependencies<Context>} deps - The sources, the card, the randomness and the cache.
 * @param {ProtectedSettings} settings - What to save, validated.
 * @param {Context | undefined} context - The command's open interactive phase, if any.
 *
 * @throws {Error} If the person keeps the existing key, a configuration file appeared meanwhile, or the card refuses.
 */
async function createProtected<Context>(
  deps: ConfigDependencies<Context>,
  settings: ProtectedSettings,
  context: Context | undefined,
): Promise<void> {
  await deps.keyStore.open(undefined, context, async (slot) => {
    const disk = await readConfigDisk(deps.sources);
    if (encryptedDisk(disk) !== undefined) {
      throw new Error(CONFIG_MESSAGES.configAlreadyEncrypted);
    }
    const existing = await slot.read();
    try {
      if (existing.length > 0 && !(await slot.confirmReplace())) {
        throw new Error(CONFIG_MESSAGES.configEncryptAborted);
      }
    } finally {
      existing.fill(0);
    }
    await saveIn(deps, disk.path, slot, settings);
  });
}

/**
 * Changes the protected settings, or saves the first ones over the defaults when there is no file.
 *
 * @param {ConfigDependencies<Context>} deps - The sources, the card, the randomness and the cache.
 * @param {(settings: ProtectedSettings) => ProtectedSettings} change - Gives the new settings.
 * @param {Context | undefined} context - The command's open interactive phase, if any.
 *
 * @returns {Promise<AppConfig>} The configuration after the change.
 * @throws {Error} If the file is plain, the settings are invalid, or the card refuses or does not match the file.
 */
async function saveChange<Context>(
  deps: ConfigDependencies<Context>,
  change: (settings: ProtectedSettings) => ProtectedSettings,
  context: Context | undefined,
): Promise<AppConfig> {
  const read = await readConfigDisk(deps.sources);
  const disk = encryptedDisk(read);
  if (disk !== undefined) {
    return await changeProtected(deps, disk, change, context);
  }
  const first = change({ ...DEFAULT_SETTINGS, apiKey: undefined });
  await createProtected(deps, first, context);
  return appConfig(read, first);
}

/**
 * Changes the settings and saves them encrypted.
 *
 * @param {ConfigDependencies<Context>} deps - The sources, the card, the randomness and the cache.
 * @param {ConfigChange} change - Gives the new settings from the current ones.
 * @param {Context | undefined} context - The command's open interactive phase, if any.
 *
 * @returns {Promise<AppConfig>} The configuration after the change.
 * @throws {Error} If the current or the changed configuration is invalid, or it cannot be written.
 */
export async function updateConfiguration<Context>(
  deps: ConfigDependencies<Context>,
  change: ConfigChange,
  context: Context | undefined,
): Promise<AppConfig> {
  return await saveChange(
    deps,
    (current) => ({
      ...parseWith(configSettingsSchema, change(settingsOf(current)), CONFIG_MESSAGES.configContext),
      apiKey: current.apiKey,
    }),
    context,
  );
}

/**
 * Stores the API key in the configuration.
 *
 * @param {ConfigDependencies<Context>} deps - The sources, the card, the randomness and the cache.
 * @param {string} apiKey - The key as typed.
 * @param {Context | undefined} context - The command's open interactive phase, if any.
 *
 * @throws {Error} If the key is malformed, the file is plain, or the card refuses.
 */
export async function storeApiKey<Context>(
  deps: ConfigDependencies<Context>,
  apiKey: string,
  context: Context | undefined,
): Promise<void> {
  const valid = parseWith(apiKeySchema, apiKey, CONFIG_MESSAGES.apiKeyContext);
  await saveChange(deps, (current) => ({ ...current, apiKey: valid }), context);
}
