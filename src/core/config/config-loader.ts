import { join, dirname } from 'node:path';
import { parseWith } from '#src/shared/validation/validation.ts';
import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import { configFileSchema, configEnvironmentSchema } from '#src/core/config/config.schemas.ts';
import type {
  AppConfig,
  ConfigFile,
  ConfigFiles,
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
 * Reads the configuration file.
 *
 * @param {ConfigFiles} files - Reads the file system.
 * @param {string} path - The configuration file.
 *
 * @returns {Promise<string | undefined>} The file's content, or `undefined` when there is no file.
 * @throws {Error} If the file exists but cannot be read.
 */
async function readConfigText(files: ConfigFiles, path: string): Promise<string | undefined> {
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
function parseConfigJson(text: string, path: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(CONFIG_MESSAGES.configNotJson(path), { cause: error });
  }
}

/**
 * Reads the environment and the configuration file, both validated with zod.
 *
 * @param {ConfigSources} sources - The environment, the home directory and the file system.
 *
 * @returns {Promise<{ environment: ConfigEnvironment; path: string; file: ConfigFile }>} The environment, the path of
 * the file, and the file (the defaults, offline, when there is none).
 * @throws {Error} If an environment variable is invalid, or the file is not JSON or invalid.
 */
async function readConfig(
  sources: ConfigSources,
): Promise<{ environment: ConfigEnvironment; path: string; file: ConfigFile }> {
  const environment = parseWith(configEnvironmentSchema, sources.environment, CONFIG_MESSAGES.environmentContext);
  const path = configPath(environment, sources.homeDirectory);
  const text = await readConfigText(sources.files, path);
  const file =
    text === undefined
      ? DEFAULT_CONFIG_FILE
      : parseWith(configFileSchema, parseConfigJson(text, path), CONFIG_MESSAGES.configContext);
  return { environment, path, file };
}

/**
 * Loads the configuration: the environment variables and the file. The file holds no secret and refuses an API key:
 * the key only comes from `YKWALLET_API_KEY`, for example from a password manager. Without a file, `ykwallet` is offline.
 *
 * @param {ConfigSources} sources - The environment, the home directory and the file system.
 *
 * @returns {Promise<AppConfig>} The validated configuration.
 * @throws {Error} If an environment variable is invalid, or the file is not JSON or invalid (an API key in it
 * included).
 */
export async function loadConfig(sources: ConfigSources): Promise<AppConfig> {
  const { environment, path, file } = await readConfig(sources);
  return { ...file, path, apiKey: environment.apiKey };
}

/**
 * Changes the configuration file: reads it, applies the change, validates the result as a file read back would be,
 * and writes it as indented JSON, creating its folder when needed.
 *
 * @param {ConfigSources} sources - The environment, the home directory and the file system.
 * @param {(file: ConfigFile) => ConfigFile} change - Gives the new file from the current one.
 *
 * @returns {Promise<AppConfig>} The configuration after the change.
 * @throws {Error} If the current file or the changed one is invalid, or the file cannot be written.
 */
export async function updateConfig(
  sources: ConfigSources,
  change: (file: ConfigFile) => ConfigFile,
): Promise<AppConfig> {
  const { environment, path, file } = await readConfig(sources);
  const changed = parseWith(configFileSchema, change(file), CONFIG_MESSAGES.configContext);
  await sources.files.makeDirectory(dirname(path));
  await sources.files.writeText(path, `${JSON.stringify(changed, undefined, CONFIG_JSON_INDENT)}\n`);
  return { ...changed, path, apiKey: environment.apiKey };
}
