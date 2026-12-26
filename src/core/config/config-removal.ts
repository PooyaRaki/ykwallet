// Deleting a configuration once the key that opens it is gone from its card.
import { configPath } from '#src/core/config/config-path.ts';
import { configurationState } from '#src/core/config/config-reader.ts';
import type { ConfigDependencies } from '#src/core/config/config.types.ts';

/**
 * Deletes the encrypted file of a wiped card, so the next command starts from the defaults. Without one, or with a file
 * that is refused, it does nothing.
 *
 * @param {ConfigDependencies} deps - The sources.
 * @param {string} serial - Serial of the card, whose configuration key must be gone.
 *
 * @throws {Error} If it cannot be deleted.
 */
export async function removeConfiguration(deps: ConfigDependencies, serial: string): Promise<void> {
  const { kind } = await configurationState(deps, serial);
  if (kind === 'encrypted') {
    await deps.sources.files.remove(configPath(deps.sources, serial));
  }
}
