import { configPath } from '#src/core/config/config-path.ts';
import { parseWith } from '#src/shared/validation/validation.ts';
import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import { CONFIG_JSON_INDENT } from '#src/core/config/config.constants.ts';
import { readOptionalText } from '#src/shared/files/read-optional-text.ts';
import type { ConfigDisk, ConfigContent, ConfigSources } from '#src/core/config/config.types.ts';
import { configEnvironmentSchema, encryptedConfigFileSchema } from '#src/core/config/config.schemas.ts';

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
 * Tells the envelope, which it validates, from a plain file, whose content is never used.
 *
 * @param {string} text - The file's content.
 * @param {string} path - The file, named in the errors.
 *
 * @returns {ConfigContent} `plain`, or the envelope with the exact text.
 * @throws {Error} If the text is not JSON, or an envelope that is not valid.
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
  return { kind: 'plain' };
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
 * Reads what a card's configuration file holds, without the card and whatever the environment says.
 *
 * @param {ConfigSources} sources - The home directory and the file system.
 * @param {string} serial - Serial of the card whose file is read.
 *
 * @returns {Promise<ConfigContent>} The content; `none` when there is no file.
 * @throws {Error} If the file cannot be read, or is not JSON or invalid.
 */
export async function readConfigContent(sources: ConfigSources, serial: string): Promise<ConfigContent> {
  const path = configPath(sources, serial);
  const text = await readOptionalText(sources.files.readText, path);
  return text === undefined ? { kind: 'none' } : parseContent(text, path);
}

/**
 * Reads the environment and the envelope of a card's configuration file, both validated with zod, without the card.
 *
 * @param {ConfigSources} sources - The environment, the home directory and the file system.
 * @param {string} serial - Serial of the card whose file is read.
 *
 * @returns {Promise<ConfigDisk>} The environment, the path of the file, and what it holds (the defaults when there is
 * none).
 * @throws {Error} If an environment variable is invalid, or the file is not JSON or invalid.
 */
export async function readConfigDisk(sources: ConfigSources, serial: string): Promise<ConfigDisk> {
  const environment = parseWith(configEnvironmentSchema, sources.environment, CONFIG_MESSAGES.environmentContext);
  return { environment, path: configPath(sources, serial), content: await readConfigContent(sources, serial) };
}

/**
 * The text the tool writes for a configuration value: indented JSON and a final newline.
 *
 * @param {unknown} value - The envelope.
 *
 * @returns {string} The file's text.
 */
export function configText(value: unknown): string {
  return `${JSON.stringify(value, undefined, CONFIG_JSON_INDENT)}\n`;
}
