// The flow of `ykwallet mode`: read or write the mode in the configuration file. It knows nothing of arguments or stdout.
import type { AppConfig } from '#src/core/config/config.types.ts';
import type { ModeModuleDependencies } from '#src/modules/mode/mode.types.ts';
import type { ConnectivityMode } from '#src/shared/connectivity/connectivity.types.ts';

/**
 * Reads the configuration, or writes the mode into it.
 *
 * @param {ConnectivityMode | undefined} mode - The mode to switch to; `undefined` only reads.
 * @param {ModeModuleDependencies} deps - The configuration.
 *
 * @returns {Promise<AppConfig>} The configuration, with the mode now in force.
 * @throws {Error} If the configuration is invalid or cannot be written.
 */
export async function applyMode(mode: ConnectivityMode | undefined, deps: ModeModuleDependencies): Promise<AppConfig> {
  return mode === undefined ? await deps.config.load() : await deps.config.update((file) => ({ ...file, mode }));
}
