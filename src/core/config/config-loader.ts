import { dirname } from 'node:path';
import { configPath } from '#src/core/config/config-path.ts';
import { parseWith } from '#src/shared/validation/validation.ts';
import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import { readOptionalText } from '#src/shared/files/read-optional-text.ts';
import { CONFIG_JSON_INDENT, CONFIG_TEMP_SUFFIX } from '#src/core/config/config.constants.ts';
import { configEnvironmentSchema, encryptedConfigFileSchema } from '#src/core/config/config.schemas.ts';
import type {
  ConfigDisk,
  ConfigFiles,
  ConfigContent,
  ConfigSources,
  ConfigSettings,
} from '#src/core/config/config.types.ts';

/**
 * Whether parsed JSON is an encrypted configuration: an object with an `encrypted` key.
 *
 * @param {unknown} value - The parsed file.
 *
 * @returns {boolean} `true` for the envelope form.
 */
function isEnvelope(value: unknown): boolean {
  return typeof value === 'object' && value !== null && Object.hasOwn(value, 'encrypted');
}

/**
 * Validates the configuration file's text as the plain form or the envelope.
 *
 * @param {string} text - The file's content.
 * @param {string} path - The file, named in the errors.
 *
 * @returns {ConfigContent} The plain file, or the envelope with the exact text.
 * @throws {Error} If the text is not JSON or not valid in its form.
 */
function parseContent(text: string, path: string): ConfigContent {
  const parsed = parseConfigJson(text, path);
  if (isEnvelope(parsed)) {
    return {
      kind: 'encrypted',
      file: parseWith(encryptedConfigFileSchema, parsed, CONFIG_MESSAGES.configContext),
      text,
    };
  }
  return { kind: 'plain', value: parsed };
}

/**
 * Parses the configuration file's text.
 *
 * @param {string} text - The file's content.
 * @param {string} path - The file, named in the error.
 *
 * @returns {unknown} The parsed value, not yet validated.
 * @throws {Error} If the text is not JSON.
 */
export function parseConfigJson(text: string, path: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(CONFIG_MESSAGES.configNotJson(path), { cause: error });
  }
}

/**
 * Reads the environment and the configuration file, both validated with zod, without the card: a plain file is read
 * whole, an encrypted one only as its envelope.
 *
 * @param {ConfigSources} sources - The environment, the home directory and the file system.
 *
 * @returns {Promise<ConfigDisk>} The environment, the path of the file, and what it holds (the defaults, offline, when
 * there is none).
 * @throws {Error} If an environment variable is invalid, or the file is not JSON or invalid.
 */
export async function readConfigDisk(sources: ConfigSources): Promise<ConfigDisk> {
  const environment = parseWith(configEnvironmentSchema, sources.environment, CONFIG_MESSAGES.environmentContext);
  const path = configPath(sources);
  const text = await readOptionalText(sources.files.readText, path);
  if (text === undefined) {
    return { environment, path, content: { kind: 'none' } };
  }
  return { environment, path, content: parseContent(text, path) };
}

/**
 * The text the tool writes for a configuration value: indented JSON and a final newline.
 *
 * @param {unknown} value - The plain file or the envelope.
 *
 * @returns {string} The file's text.
 */
export function configText(value: unknown): string {
  return `${JSON.stringify(value, undefined, CONFIG_JSON_INDENT)}\n`;
}

/**
 * Writes a plain configuration file, creating its folder when needed. It is a new file moved over the old one, so only
 * its owner can read it, and a failure leaves the old one whole.
 *
 * @param {ConfigFiles} files - Writes the file system.
 * @param {string} path - The configuration file.
 * @param {ConfigSettings} settings - The validated file.
 */
export async function writePlainConfig(files: ConfigFiles, path: string, settings: ConfigSettings): Promise<void> {
  const tmp = `${path}${CONFIG_TEMP_SUFFIX}`;
  await files.makeDirectory(dirname(path));
  await files.writeText(tmp, configText(settings));
  await files.rename(tmp, path);
}
