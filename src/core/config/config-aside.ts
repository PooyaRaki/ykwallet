// Moving a configuration aside once the key that opens it is gone from its card.
import { configPath } from '#src/core/config/config-path.ts';
import { configurationState } from '#src/core/config/config-reader.ts';
import { CONFIG_OLD_SUFFIX } from '#src/core/config/config.constants.ts';
import type { ConfigFiles, ConfigDependencies } from '#src/core/config/config.types.ts';

/**
 * Renames a configuration file nothing can open any more, over an older one of the same card, which is just as lost.
 *
 * @param {ConfigFiles} files - Reads and writes the file system.
 * @param {string} path - The configuration file.
 *
 * @returns {Promise<string>} Where the file is now.
 * @throws {Error} If it cannot be renamed.
 */
export async function moveAside(files: ConfigFiles, path: string): Promise<string> {
  const aside = `${path}${CONFIG_OLD_SUFFIX}`;
  await files.rename(path, aside);
  return aside;
}

/**
 * Moves the encrypted file of a wiped card aside, so the next command starts from the defaults.
 *
 * @param {ConfigDependencies} deps - The sources.
 * @param {string} serial - Serial of the card.
 *
 * @returns {Promise<string | undefined>} Where the file is now; `undefined` when there is no encrypted file.
 * @throws {Error} If it cannot be renamed.
 */
export async function setConfigurationAside(deps: ConfigDependencies, serial: string): Promise<string | undefined> {
  const { kind } = await configurationState(deps, serial);
  return kind === 'encrypted' ? await moveAside(deps.sources.files, configPath(deps.sources, serial)) : undefined;
}
