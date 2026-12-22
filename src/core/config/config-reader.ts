// Reading the configuration: the file, unlocked on its card, or the defaults.
import { parseWith } from '#src/shared/validation/validation.ts';
import { readConfigDisk } from '#src/core/config/config-loader.ts';
import { openProtected } from '#src/core/config/config-encrypted.ts';
import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import { DEFAULT_SETTINGS } from '#src/core/config/config.constants.ts';
import { protectedSettingsSchema } from '#src/core/config/config.schemas.ts';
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
 * @param {ConfigDependencies<Context>} deps - The sources and the randomness.
 * @param {string} path - The configuration file.
 *
 * @returns {EncryptedConfigIo} The file system, the path and the randomness.
 */
export function ioOf<Context>(deps: ConfigDependencies<Context>, path: string): EncryptedConfigIo {
  return { files: deps.sources.files, path, random: deps.random };
}

/**
 * The settings only, without the API key next to them.
 *
 * @param {ConfigSettings} settings - Protected settings.
 *
 * @returns {ConfigSettings} The mode, the services and the Bitcoin section, nothing else.
 */
export function settingsOf(settings: ConfigSettings): ConfigSettings {
  const { mode, txServices, queueService, bitcoin } = settings;
  return { mode, txServices, queueService, bitcoin };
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
 * Reads the file again in an unlocked card session and decrypts it, keeping the settings sealed for the run. Reading it
 * here, not before the PIN prompt, means a save another run made while this one waited is what gets checked against the
 * card, rather than a stale copy that would look tampered with.
 *
 * @param {ConfigDependencies<Context>} deps - The sources, the randomness and the cache.
 * @param {ConfigKeySlot} slot - DO 0103 of the unlocked card.
 *
 * @returns {Promise<{ disk: EncryptedDisk; settings: ProtectedSettings }>} The file as read now, and its settings.
 * @throws {Error} If the file is plain or gone now, the card holds no key, the file is not the latest or does not decrypt, or
 * its content is invalid.
 */
export async function decryptFresh<Context>(
  deps: ConfigDependencies<Context>,
  slot: ConfigKeySlot,
): Promise<{ disk: EncryptedDisk; settings: ProtectedSettings }> {
  const disk = encryptedDisk(await readConfigDisk(deps.sources));
  if (disk === undefined) {
    throw new Error(CONFIG_MESSAGES.configNotEncrypted);
  }
  const json = await openProtected(ioOf(deps, disk.path), disk.content.text, slot);
  try {
    const settings = parseWith(
      protectedSettingsSchema,
      JSON.parse(json.toString('utf8')),
      CONFIG_MESSAGES.configContext,
    );
    deps.cache.store(json);
    return { disk, settings };
  } finally {
    json.fill(0);
  }
}

/**
 * Loads the configuration. The file is unlocked on the card it names, once per run, then read from the sealed copy.
 * Without a file the defaults hold, and no card is needed.
 *
 * @param {ConfigDependencies<Context>} deps - The sources, the card, the randomness and the cache.
 * @param {Context | undefined} context - The command's open interactive phase, if any.
 *
 * @returns {Promise<AppConfig>} The validated configuration.
 * @throws {Error} If the environment or the file is invalid, the file is plain, or the card refuses or does not match
 * it.
 */
export async function loadConfiguration<Context>(
  deps: ConfigDependencies<Context>,
  context: Context | undefined,
): Promise<AppConfig> {
  const read = await readConfigDisk(deps.sources);
  const disk = encryptedDisk(read);
  if (disk === undefined) {
    return appConfig(read, { ...DEFAULT_SETTINGS, apiKey: undefined });
  }
  const cached = deps.cache.read();
  if (cached !== undefined) {
    return appConfig(disk, cached);
  }
  const { card } = disk.content.file.encrypted;
  const fresh = await deps.keyStore.open(card, context, (slot) => decryptFresh(deps, slot));
  return appConfig(fresh.disk, fresh.settings);
}

/**
 * Tells what is on the disk, and which card an encrypted file needs, without the card. It never fails: setup must not
 * be blocked by a file it does not read, so one that is plain or does not parse is only `refused` here, and the command
 * that loads it reports why.
 *
 * @param {ConfigDependencies<Context>} deps - The sources.
 *
 * @returns {Promise<ConfigState>} `none`, `refused`, or `encrypted` with the card's serial.
 */
export async function configurationState<Context>(deps: ConfigDependencies<Context>): Promise<ConfigState> {
  try {
    const { content } = await readConfigDisk(deps.sources);
    if (content.kind === 'encrypted') {
      return { kind: 'encrypted', card: content.file.encrypted.card };
    }
    return { kind: content.kind === 'none' ? 'none' : 'refused' };
  } catch {
    return { kind: 'refused' };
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
