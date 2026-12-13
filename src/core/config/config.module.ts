import { loadConfig, updateConfig } from '#src/core/config/config-loader.ts';
import type { AppConfig, ConfigFile, ConfigModule, ConfigSources } from '#src/core/config/config.types.ts';

/**
 * Builds the config module, as Nest's ConfigModule: the configuration of `ykwallet`, read from where the process says.
 *
 * @param {ConfigSources} sources - The environment, the home directory and the files.
 *
 * @returns {ConfigModule} Loads the configuration when a command asks for it, and changes it.
 */
export function createConfigModule(sources: ConfigSources): ConfigModule {
  return {
    load: (): Promise<AppConfig> => loadConfig(sources),
    update: (change: (file: ConfigFile) => ConfigFile): Promise<AppConfig> => updateConfig(sources, change),
  };
}
