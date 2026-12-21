import { join, dirname } from 'node:path';
import { parseWith } from '#src/shared/validation/validation.ts';
import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import {
  configFileSchema,
  configEnvironmentSchema,
  encryptedConfigFileSchema,
} from '#src/core/config/config.schemas.ts';
import type {
  ConfigDisk,
  ConfigFile,
  ConfigFiles,
  ConfigContent,
  ConfigSources,
  ConfigEnvironment,
} from '#src/core/config/config.types.ts';
import {
  CONFIG_FILE,
  FILE_NOT_FOUND,
  CONFIG_JSON_INDENT,
  DEFAULT_CONFIG_FILE,
  DEFAULT_CONFIG_HOME,
} from '#src/core/config/config.constants.ts';

/**
 * Finds the configuration file: `ykwallet/config.json` in `$XDG_CONFIG_HOME`, or in `~/.config` when that is unset.
 *
 * @param {ConfigEnvironment} environment - The validated environment.
 * @param {string} homeDirectory - The user's home directory.
 *
 * @returns {string} The path of the configuration file, which may not exist.
 */
function configPath(environment: ConfigEnvironment, homeDirectory: string): string {
  return join(environment.configHome ?? join(homeDirectory, DEFAULT_CONFIG_HOME), ...CONFIG_FILE);
}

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
  return { kind: 'plain', file: parseWith(configFileSchema, parsed, CONFIG_MESSAGES.configContext) };
}

/**
 * Reads the configuration file.
 *
 * @param {ConfigFiles} files - Reads the file system.
 * @param {string} path - The configuration file.
 *
 * @returns {Promise<string | undefined>} The file's content, or `undefined` when there is no file.
 * @throws {Error} If the file exists but cannot be read.
 */
export async function readConfigText(files: ConfigFiles, path: string): Promise<string | undefined> {
  try {
    return await files.readText(path);
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === FILE_NOT_FOUND) {
      return undefined;
    }
    throw error;
  }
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
  const path = configPath(environment, sources.homeDirectory);
  const text = await readConfigText(sources.files, path);
  if (text === undefined) {
    return { environment, path, content: { kind: 'plain', file: DEFAULT_CONFIG_FILE } };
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
 * Writes a plain configuration file, creating its folder when needed.
 *
 * @param {ConfigFiles} files - Writes the file system.
 * @param {string} path - The configuration file.
 * @param {ConfigFile} file - The validated file.
 */
export async function writePlainConfig(files: ConfigFiles, path: string, file: ConfigFile): Promise<void> {
  await files.makeDirectory(dirname(path));
  await files.writeText(path, configText(file));
}
