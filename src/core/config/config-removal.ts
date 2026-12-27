// Deleting a configuration once the key that opens it is gone from its card.
import { configPath } from '#src/core/config/config-path.ts';
import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import { readConfigContent } from '#src/core/config/config-loader.ts';
import type { ConfigState, ConfigDependencies } from '#src/core/config/config.types.ts';

/**
 * Deletes the encrypted file of a wiped card, so the next command starts from the defaults. A file that cannot be told
 * to be an encrypted configuration stays, and is an error, so the caller never takes it for deleted.
 *
 * @param {ConfigDependencies} deps - The sources.
 * @param {string} serial - Serial of the card, whose configuration key must be gone.
 *
 * @returns {Promise<ConfigState>} What was there: `encrypted` when a file was deleted, `none` when there was none.
 * @throws {Error} If the file is plain or invalid, or cannot be read or deleted.
 */
export async function removeConfiguration(deps: ConfigDependencies, serial: string): Promise<ConfigState> {
  const path = configPath(deps.sources, serial);
  const { kind } = await readConfigContent(deps.sources, serial);
  if (kind === 'plain') {
    throw new Error(CONFIG_MESSAGES.configPlain(path));
  }
  if (kind === 'encrypted') {
    await deps.sources.files.remove(path);
  }
  return { kind };
}
