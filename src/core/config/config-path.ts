import { join, isAbsolute } from 'node:path';
import type { ConfigSources } from '#src/core/config/config.types.ts';
import {
  CONFIG_FILE,
  CONFIG_FOLDER,
  LANGUAGE_FILE,
  DEFAULT_CONFIG_HOME,
  CONFIG_HOME_VARIABLE,
} from '#src/core/config/config.constants.ts';

/**
 * Finds the tool's folder: `ykwallet` in `$XDG_CONFIG_HOME`, or in `~/.config` when that is unset or not an absolute
 * path, which the XDG specification says to ignore.
 *
 * @param {ConfigSources} sources - The environment and the home directory.
 *
 * @returns {string} The path of the folder, which may not exist.
 */
function configFolder(sources: ConfigSources): string {
  const configHome = sources.environment[CONFIG_HOME_VARIABLE];
  const home =
    configHome !== undefined && isAbsolute(configHome) ? configHome : join(sources.homeDirectory, DEFAULT_CONFIG_HOME);
  return join(home, CONFIG_FOLDER);
}

/**
 * Finds the encrypted configuration of a card, `config-<serial>.json` in the tool's folder. Each card has its own, as
 * only that card holds the key of its file.
 *
 * @param {ConfigSources} sources - The environment and the home directory.
 * @param {string} serial - Serial of the card, as 8 upper-case hex digits.
 *
 * @returns {string} The path of the file, which may not exist.
 */
export function configPath(sources: ConfigSources, serial: string): string {
  return join(configFolder(sources), `${CONFIG_FILE.PREFIX}${serial}${CONFIG_FILE.EXTENSION}`);
}

/**
 * Finds the language setting, `language.json` in the tool's folder.
 *
 * @param {ConfigSources} sources - The environment and the home directory.
 *
 * @returns {string} The path of the file, which may not exist.
 */
export function languagePath(sources: ConfigSources): string {
  return join(configFolder(sources), LANGUAGE_FILE);
}
