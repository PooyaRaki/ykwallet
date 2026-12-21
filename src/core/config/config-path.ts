import { join, isAbsolute } from 'node:path';
import type { ConfigSources } from '#src/core/config/config.types.ts';
import { CONFIG_FILE, DEFAULT_CONFIG_HOME, CONFIG_HOME_VARIABLE } from '#src/core/config/config.constants.ts';

/**
 * Finds the configuration file: `ykwallet/config.json` in `$XDG_CONFIG_HOME`, or in `~/.config` when that is unset or
 * not an absolute path, which the XDG specification says to ignore.
 *
 * @param {ConfigSources} sources - The environment and the home directory.
 *
 * @returns {string} The path of the configuration file, which may not exist.
 */
export function configPath(sources: ConfigSources): string {
  const configHome = sources.environment[CONFIG_HOME_VARIABLE];
  const folder =
    configHome !== undefined && isAbsolute(configHome) ? configHome : join(sources.homeDirectory, DEFAULT_CONFIG_HOME);
  return join(folder, ...CONFIG_FILE);
}
