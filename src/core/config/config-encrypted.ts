import { dirname } from 'node:path';
import { parseWith } from '#src/shared/validation/validation.ts';
import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import { readOptionalText } from '#src/shared/files/read-optional-text.ts';
import { encryptedConfigFileSchema } from '#src/core/config/config.schemas.ts';
import { configText, parseConfigJson } from '#src/core/config/config-loader.ts';
import { openConfig, sealConfig, configDigest } from '#src/core/config/config-envelope.ts';
import { CONFIG_KEY_BYTES, CONFIG_TEMP_SUFFIX } from '#src/core/config/config.constants.ts';
import { decodeConfigKeyRecord, encodeConfigKeyRecord } from '#src/core/config/config-key-record.ts';
import type {
  ConfigKeySlot,
  EncryptedConfigIo,
  ProtectedSettings,
  EncryptedConfigFile,
} from '#src/core/config/config.types.ts';

/**
 * Parses the text of an encrypted file.
 *
 * @param {string} text - The file's text.
 * @param {string} path - The file, named in the error.
 *
 * @returns {EncryptedConfigFile} The validated envelope.
 * @throws {Error} If the text is not JSON or not an envelope.
 */
function parseEnvelope(text: string, path: string): EncryptedConfigFile {
  return parseWith(encryptedConfigFileSchema, parseConfigJson(text, path), CONFIG_MESSAGES.configContext);
}

/**
 * The file the card's digest names: the one on disk, or the temporary file of a save whose last step (the rename)
 * failed, which is then moved into place.
 *
 * @param {EncryptedConfigIo} io - The file system and the path.
 * @param {string} text - The file on disk.
 * @param {Buffer} digest - The digest the card holds.
 *
 * @returns {Promise<string>} The text of the latest file.
 * @throws {Error} `CONFIG_MESSAGES.configNotLatest` if neither file matches (an edit, or an older copy put back), or
 * `configTempLeftover` if a temporary file exists but does not match either.
 */
async function latestText(io: EncryptedConfigIo, text: string, digest: Buffer): Promise<string> {
  if (configDigest(text).equals(digest)) {
    return text;
  }
  const tmp = `${io.path}${CONFIG_TEMP_SUFFIX}`;
  const pending = await readOptionalText(io.files.readText, tmp);
  if (pending === undefined) {
    throw new Error(CONFIG_MESSAGES.configNotLatest);
  }
  if (!configDigest(pending).equals(digest)) {
    throw new Error(CONFIG_MESSAGES.configTempLeftover(tmp));
  }
  await io.files.rename(tmp, io.path);
  return pending;
}

/**
 * Writes an encrypted file in the order that survives a failure at any step: the temporary file, then the key and
 * digest on the card, then the rename into place.
 *
 * @param {EncryptedConfigIo} io - The file system and the path.
 * @param {ConfigKeySlot} slot - DO 0103 of the unlocked card.
 * @param {string} text - The encrypted file's text.
 * @param {Buffer} key - The key that encrypted it (not modified; the caller zeroes it).
 *
 * @throws {Error} If the file or the card cannot be written.
 */
async function writeSealed(io: EncryptedConfigIo, slot: ConfigKeySlot, text: string, key: Buffer): Promise<void> {
  const tmp = `${io.path}${CONFIG_TEMP_SUFFIX}`;
  await io.files.makeDirectory(dirname(io.path));
  await io.files.writeText(tmp, text);
  const record = encodeConfigKeyRecord({ key, digest: configDigest(text) });
  try {
    await slot.write(record);
  } finally {
    record.fill(0);
  }
  await io.files.rename(tmp, io.path);
}

/**
 * Reads the key and digest from the unlocked card, checks the file against the digest and decrypts it.
 *
 * @param {EncryptedConfigIo} io - The file system and the path.
 * @param {string} text - The file on disk.
 * @param {ConfigKeySlot} slot - DO 0103 of the unlocked card.
 *
 * @returns {Promise<Buffer>} The JSON of the protected settings; the caller zeroes it.
 * @throws {Error} If the card holds no key, the file is not the latest, or it does not decrypt.
 */
export async function openProtected(io: EncryptedConfigIo, text: string, slot: ConfigKeySlot): Promise<Buffer> {
  const bytes = await slot.read();
  let record: ReturnType<typeof decodeConfigKeyRecord>;
  try {
    record = decodeConfigKeyRecord(bytes);
  } finally {
    bytes.fill(0);
  }
  try {
    return openConfig(parseEnvelope(await latestText(io, text, record.digest), io.path), record.key);
  } finally {
    record.key.fill(0);
  }
}

/**
 * Encrypts the settings under a new key and saves them. A failure before the card write leaves the old file and key;
 * a failed rename leaves a temporary file the next load finishes moving.
 *
 * @param {EncryptedConfigIo} io - The file system, the path and the randomness.
 * @param {ConfigKeySlot} slot - DO 0103 of the unlocked card.
 * @param {ProtectedSettings} settings - What to save.
 *
 * @returns {Promise<Buffer>} The JSON of the settings saved, for the run's sealed copy; the caller zeroes it.
 * @throws {Error} If the file or the card cannot be written.
 */
export async function sealProtected(
  io: EncryptedConfigIo,
  slot: ConfigKeySlot,
  settings: ProtectedSettings,
): Promise<Buffer> {
  const key = io.random(CONFIG_KEY_BYTES);
  const json = Buffer.from(JSON.stringify(settings), 'utf8');
  try {
    await writeSealed(
      io,
      slot,
      configText(sealConfig(json, key, { card: slot.serial, language: settings.language }, io.random)),
      key,
    );
    return json;
  } catch (error) {
    json.fill(0);
    throw error;
  } finally {
    key.fill(0);
  }
}
