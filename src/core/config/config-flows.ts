import { parseWith } from '#src/shared/validation/validation.ts';
import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import { openProtected, sealProtected } from '#src/core/config/config-encrypted.ts';
import { readConfigDisk, writePlainConfig } from '#src/core/config/config-loader.ts';
import { apiKeySchema, configFileSchema, protectedSettingsSchema } from '#src/core/config/config.schemas.ts';
import type {
  AppConfig,
  ConfigDisk,
  ConfigFile,
  ConfigState,
  ConfigKeySlot,
  DecryptResult,
  EncryptedDisk,
  ConfigSettings,
  EncryptedConfigIo,
  ProtectedSettings,
  ConfigDependencies,
} from '#src/core/config/config.types.ts';

/**
 * What the encrypted-file helpers need from the dependencies.
 *
 * @param {ConfigDependencies<Context>} deps - The sources and the randomness.
 * @param {string} path - The configuration file.
 *
 * @returns {EncryptedConfigIo} The file system, the path and the randomness.
 */
function ioOf<Context>(deps: ConfigDependencies<Context>, path: string): EncryptedConfigIo {
  return { files: deps.sources.files, path, random: deps.random };
}

/**
 * The settings only, as a plain file holds them.
 *
 * @param {ConfigSettings} settings - Plain or protected settings.
 *
 * @returns {ConfigSettings} The language, the mode, the services and the Bitcoin section, nothing else.
 */
function settingsOf(settings: ConfigSettings): ConfigSettings {
  const { language, mode, txServices, queueService, bitcoin } = settings;
  return { language, mode, txServices, queueService, bitcoin };
}

/**
 * The configuration of a plain file.
 *
 * @param {ConfigDisk} disk - The environment and the path.
 * @param {ConfigFile} file - The validated file.
 *
 * @returns {AppConfig} The configuration, with the API key from the environment.
 */
function plainConfig(disk: ConfigDisk, file: ConfigFile): AppConfig {
  return { ...file, path: disk.path, apiKey: disk.environment.apiKey };
}

/**
 * The configuration of an encrypted file.
 *
 * @param {ConfigDisk} disk - The environment and the path.
 * @param {ProtectedSettings} settings - The decrypted settings.
 *
 * @returns {AppConfig} The configuration; `YKWALLET_API_KEY` wins over the stored key.
 */
function protectedConfig(disk: ConfigDisk, settings: ProtectedSettings): AppConfig {
  return {
    ...settingsOf(settings),
    encryptionPrompt: undefined,
    path: disk.path,
    apiKey: disk.environment.apiKey ?? settings.apiKey,
  };
}

/**
 * Reads the file again in an unlocked card session and decrypts it, keeping the settings sealed for the run. Reading it
 * here, not before the PIN prompt, means a save another run made while this one waited is what gets checked against the
 * card, rather than a stale copy that would look tampered with.
 *
 * @param {ConfigDependencies<Context>} deps - The sources, the randomness and the cache.
 * @param {ConfigKeySlot} slot - DO 0103 of the unlocked card.
 *
 * @returns {Promise<{ disk: EncryptedDisk; settings: ProtectedSettings }>} The file as read now, and its settings.
 * @throws {Error} If the file is plain now, the card holds no key, the file is not the latest or does not decrypt, or
 * its content is invalid.
 */
async function decryptFresh<Context>(
  deps: ConfigDependencies<Context>,
  slot: ConfigKeySlot,
): Promise<{ disk: EncryptedDisk; settings: ProtectedSettings }> {
  const disk = await readConfigDisk(deps.sources);
  const { content } = disk;
  if (content.kind === 'plain') {
    throw new Error(CONFIG_MESSAGES.configNotEncrypted);
  }
  const json = await openProtected(ioOf(deps, disk.path), content.text, slot);
  try {
    const settings = parseWith(
      protectedSettingsSchema,
      JSON.parse(json.toString('utf8')),
      CONFIG_MESSAGES.configContext,
    );
    deps.cache.store(json);
    return { disk: { ...disk, content }, settings };
  } finally {
    json.fill(0);
  }
}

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
    return protectedConfig(current.disk, changed);
  });
}

/**
 * Encrypts a configuration just saved as plain JSON, when the person said yes to the offer. The save already stands,
 * so a failure here says so instead of reading as if nothing was saved.
 *
 * @param {ConfigDependencies<Context>} deps - The sources, the card, the randomness and the cache.
 * @param {Context | undefined} context - The command's open interactive phase, if any.
 *
 * @returns {Promise<AppConfig>} The configuration, now encrypted.
 * @throws {Error} `CONFIG_MESSAGES.savedNotEncrypted`, with the failure as its cause (a cancelled prompt stays one).
 */
async function encryptAfterSave<Context>(
  deps: ConfigDependencies<Context>,
  context: Context | undefined,
): Promise<AppConfig> {
  try {
    await encryptConfiguration(deps, context);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(CONFIG_MESSAGES.savedNotEncrypted(reason), { cause: error });
  }
  return await loadConfiguration(deps, context);
}

/**
 * Changes a plain configuration, then offers to encrypt it unless the person chose never to be asked.
 *
 * @param {ConfigDependencies<Context>} deps - The sources, the card, the randomness and the cache.
 * @param {ConfigDisk} disk - The plain file.
 * @param {ConfigFile} changed - The validated new file.
 * @param {Context | undefined} context - The command's open interactive phase, if any.
 *
 * @returns {Promise<AppConfig>} The configuration after the change (and the encryption, if accepted).
 * @throws {Error} If the file cannot be written, or the encryption fails.
 */
async function savePlain<Context>(
  deps: ConfigDependencies<Context>,
  disk: ConfigDisk,
  changed: ConfigFile,
  context: Context | undefined,
): Promise<AppConfig> {
  await writePlainConfig(deps.sources.files, disk.path, changed);
  if (changed.encryptionPrompt === false) {
    return plainConfig(disk, changed);
  }
  const answer = await deps.keyStore.offerEncryption(context);
  if (answer === 'yes') {
    return await encryptAfterSave(deps, context);
  }
  return answer === 'never' ? await declineEncryption(deps, disk, changed) : plainConfig(disk, changed);
}

/**
 * Records that the person never wants to be asked to encrypt again.
 *
 * @param {ConfigDependencies<Context>} deps - The sources.
 * @param {ConfigDisk} disk - The plain file.
 * @param {ConfigFile} file - The file just written.
 *
 * @returns {Promise<AppConfig>} The configuration, with `encryptionPrompt` false.
 * @throws {Error} If the file cannot be written.
 */
async function declineEncryption<Context>(
  deps: ConfigDependencies<Context>,
  disk: ConfigDisk,
  file: ConfigFile,
): Promise<AppConfig> {
  const declined: ConfigFile = { ...file, encryptionPrompt: false };
  await writePlainConfig(deps.sources.files, disk.path, declined);
  return plainConfig(disk, declined);
}

/**
 * Loads the configuration. An encrypted file is unlocked on the card it names, once per run, then read from the
 * sealed copy.
 *
 * @param {ConfigDependencies<Context>} deps - The sources, the card, the randomness and the cache.
 * @param {Context | undefined} context - The command's open interactive phase, if any.
 *
 * @returns {Promise<AppConfig>} The validated configuration.
 * @throws {Error} If the environment or the file is invalid, or the card refuses or does not match the file.
 */
export async function loadConfiguration<Context>(
  deps: ConfigDependencies<Context>,
  context: Context | undefined,
): Promise<AppConfig> {
  const disk = await readConfigDisk(deps.sources);
  const { content } = disk;
  if (content.kind === 'plain') {
    return plainConfig(disk, content.file);
  }
  const cached = deps.cache.read();
  if (cached !== undefined) {
    return protectedConfig(disk, cached);
  }
  const fresh = await deps.keyStore.open(content.file.encrypted.card, context, (slot) => decryptFresh(deps, slot));
  return protectedConfig(fresh.disk, fresh.settings);
}

/**
 * Tells whether the file is encrypted, and on which card, without the card. It never fails: a command that only asks
 * (signing a given transaction, setup) must not be blocked by a file it does not need, so a file or environment that
 * does not read counts as plain, and the command that loads it reports why.
 *
 * @param {ConfigDependencies<Context>} deps - The sources.
 *
 * @returns {Promise<ConfigState>} `encrypted` with the card's serial, or `plain` (no file and an unreadable one
 * included).
 */
export async function configurationState<Context>(deps: ConfigDependencies<Context>): Promise<ConfigState> {
  try {
    const { content } = await readConfigDisk(deps.sources);
    return content.kind === 'encrypted' ? { kind: 'encrypted', card: content.file.encrypted.card } : { kind: 'plain' };
  } catch {
    return { kind: 'plain' };
  }
}

/**
 * Checks a card chosen to sign: with an encrypted configuration, only the card that holds its key may sign.
 *
 * @param {ConfigDependencies<Context>} deps - The sources.
 * @param {string} serial - The card chosen to sign.
 *
 * @throws {Error} `CONFIG_MESSAGES.signerNotConfigCard` if another card holds the key.
 */
export async function requireConfigCard<Context>(deps: ConfigDependencies<Context>, serial: string): Promise<void> {
  const state = await configurationState(deps);
  if (state.kind === 'encrypted' && state.card !== serial) {
    throw new Error(CONFIG_MESSAGES.signerNotConfigCard(state.card));
  }
}

/**
 * Encrypts the plain configuration with a new key on a card the person picks, asking before it replaces a key that
 * card already holds.
 *
 * @param {ConfigDependencies<Context>} deps - The sources, the card, the randomness and the cache.
 * @param {Context | undefined} context - The command's open interactive phase, if any.
 * @param {string} [apiKey] - An API key to store with the settings.
 *
 * @returns {Promise<string>} The serial of the card that holds the key.
 * @throws {Error} If the file is already encrypted, the person keeps the existing key, or the card refuses.
 */
export async function encryptConfiguration<Context>(
  deps: ConfigDependencies<Context>,
  context: Context | undefined,
  apiKey?: string,
): Promise<string> {
  const disk = await readConfigDisk(deps.sources);
  if (disk.content.kind === 'encrypted') {
    throw new Error(CONFIG_MESSAGES.configAlreadyEncrypted);
  }
  const settings: ProtectedSettings = { ...settingsOf(disk.content.file), apiKey };
  return await deps.keyStore.open(undefined, context, async (slot) => {
    const existing = await slot.read();
    try {
      if (existing.length > 0 && !(await slot.confirmReplace())) {
        throw new Error(CONFIG_MESSAGES.configEncryptAborted);
      }
    } finally {
      existing.fill(0);
    }
    await saveIn(deps, disk.path, slot, settings);
    return slot.serial;
  });
}

/**
 * Writes the encrypted configuration back as plain JSON and clears the key on the card. A stored API key is not
 * written: a plain file refuses one.
 *
 * @param {ConfigDependencies<Context>} deps - The sources, the card, the randomness and the cache.
 * @param {Context | undefined} context - The command's open interactive phase, if any.
 *
 * @returns {Promise<DecryptResult>} Whether an API key was dropped.
 * @throws {Error} If the file is plain, or the card refuses or does not match the file.
 */
export async function decryptConfiguration<Context>(
  deps: ConfigDependencies<Context>,
  context: Context | undefined,
): Promise<DecryptResult> {
  const disk = await readConfigDisk(deps.sources);
  const { content } = disk;
  if (content.kind === 'plain') {
    throw new Error(CONFIG_MESSAGES.configNotEncrypted);
  }
  return await deps.keyStore.open(content.file.encrypted.card, context, async (slot) => {
    const { settings } = await decryptFresh(deps, slot);
    await writePlainConfig(deps.sources.files, disk.path, { ...settingsOf(settings), encryptionPrompt: undefined });
    await slot.write(Buffer.alloc(0));
    deps.cache.clear();
    return { droppedApiKey: settings.apiKey !== undefined };
  });
}

/**
 * Changes the configuration, plain or encrypted.
 *
 * @param {ConfigDependencies<Context>} deps - The sources, the card, the randomness and the cache.
 * @param {(file: ConfigFile) => ConfigFile} change - Gives the new file from the current one.
 * @param {Context | undefined} context - The command's open interactive phase, if any.
 *
 * @returns {Promise<AppConfig>} The configuration after the change.
 * @throws {Error} If the current or the changed configuration is invalid, or it cannot be written.
 */
export async function updateConfiguration<Context>(
  deps: ConfigDependencies<Context>,
  change: (file: ConfigFile) => ConfigFile,
  context: Context | undefined,
): Promise<AppConfig> {
  const disk = await readConfigDisk(deps.sources);
  const { content } = disk;
  if (content.kind === 'encrypted') {
    return await changeProtected(
      deps,
      { ...disk, content },
      (current) => {
        const file = parseWith(
          configFileSchema,
          change({ ...settingsOf(current), encryptionPrompt: undefined }),
          CONFIG_MESSAGES.configContext,
        );
        return { ...settingsOf(file), apiKey: current.apiKey };
      },
      context,
    );
  }
  const changed = parseWith(configFileSchema, change(content.file), CONFIG_MESSAGES.configContext);
  return await savePlain(deps, disk, changed, context);
}

/**
 * Stores the API key in the configuration. A plain configuration is offered to be encrypted first (even after "never",
 * since the person asked to store a secret); without a yes, nothing is stored.
 *
 * @param {ConfigDependencies<Context>} deps - The sources, the card, the randomness and the cache.
 * @param {string} apiKey - The key as typed.
 * @param {Context | undefined} context - The command's open interactive phase, if any.
 *
 * @throws {Error} If the key is malformed, the person does not agree to encrypt, or the card refuses.
 */
export async function storeApiKey<Context>(
  deps: ConfigDependencies<Context>,
  apiKey: string,
  context: Context | undefined,
): Promise<void> {
  const valid = parseWith(apiKeySchema, apiKey, CONFIG_MESSAGES.apiKeyContext);
  const disk = await readConfigDisk(deps.sources);
  const { content } = disk;
  if (content.kind === 'encrypted') {
    await changeProtected(deps, { ...disk, content }, (current) => ({ ...current, apiKey: valid }), context);
    return;
  }
  if ((await deps.keyStore.offerEncryption(context)) !== 'yes') {
    throw new Error(CONFIG_MESSAGES.apiKeyNeedsEncryption);
  }
  await encryptConfiguration(deps, context, valid);
}
