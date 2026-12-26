import { ConfigCache } from '#src/core/config/config-cache.ts';
import type { RandomBytes } from '#src/shared/secrets/secrets.types.ts';
import { setConfigurationAside } from '#src/core/config/config-aside.ts';
import { storeApiKey, updateConfiguration } from '#src/core/config/config-writer.ts';
import { loadConfiguration, configurationState } from '#src/core/config/config-reader.ts';
import type {
  AppConfig,
  ConfigState,
  ConfigChange,
  ConfigModule,
  ConfigKeySlot,
  ConfigSources,
} from '#src/core/config/config.types.ts';

/**
 * Builds the configuration module for one run: it reads a card's configuration only when a command asks, and keeps it
 * encrypted with a key only that card holds.
 *
 * @param {ConfigSources} sources - The environment, the home directory and the file system.
 * @param {RandomBytes} random - Source of keys, IVs and the sealing of the run's copy.
 *
 * @returns {ConfigModule} The configuration functions.
 */
export function createConfigModule(sources: ConfigSources, random: RandomBytes): ConfigModule {
  const cache = new ConfigCache(random);
  const deps = { sources, random, cache };
  return {
    load: (slot: ConfigKeySlot): Promise<AppConfig> => loadConfiguration(deps, slot),
    update: (change: ConfigChange, slot: ConfigKeySlot): Promise<AppConfig> => updateConfiguration(deps, change, slot),
    state: (serial: string): Promise<ConfigState> => configurationState(deps, serial),
    setAside: (serial: string): Promise<string | undefined> => setConfigurationAside(deps, serial),
    setApiKey: (apiKey: string, slot: ConfigKeySlot): Promise<void> => storeApiKey(deps, apiKey, slot),
    destroy: (): void => cache.clear(),
  };
}
