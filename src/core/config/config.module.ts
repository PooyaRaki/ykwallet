import { ConfigCache } from '#src/core/config/config-cache.ts';
import type { RandomBytes } from '#src/shared/secrets/secrets.types.ts';
import { loadConfiguration, requireConfigCard, configurationState } from '#src/core/config/config-reader.ts';
import {
  storeApiKey,
  updateConfiguration,
  decryptConfiguration,
  encryptConfiguration,
} from '#src/core/config/config-writer.ts';
import type {
  AppConfig,
  ConfigState,
  ConfigChange,
  ConfigModule,
  ConfigSources,
  DecryptResult,
  ConfigKeyStore,
  ConfigDependencies,
} from '#src/core/config/config.types.ts';

/**
 * Builds the configuration module for one run: it reads the configuration only when a command asks, and keeps it
 * encrypted through the card.
 *
 * @param {ConfigSources} sources - The environment, the home directory and the file system.
 * @param {ConfigKeyStore<Context>} keyStore - The card side of the encrypted configuration.
 * @param {RandomBytes} random - Source of keys, IVs and the sealing of the run's copy.
 *
 * @returns {ConfigModule<Context>} The configuration functions.
 */
export function createConfigModule<Context>(
  sources: ConfigSources,
  keyStore: ConfigKeyStore<Context>,
  random: RandomBytes,
): ConfigModule<Context> {
  const cache = new ConfigCache(random);
  const deps: ConfigDependencies<Context> = { sources, keyStore, random, cache };
  return {
    load: (context?: Context): Promise<AppConfig> => loadConfiguration(deps, context),
    update: (change: ConfigChange, context?: Context): Promise<AppConfig> => updateConfiguration(deps, change, context),
    state: (): Promise<ConfigState> => configurationState(deps),
    requireCard: (serial: string): Promise<void> => requireConfigCard(deps, serial),
    encrypt: (context?: Context): Promise<string> => encryptConfiguration(deps, context),
    decrypt: (context?: Context): Promise<DecryptResult> => decryptConfiguration(deps, context),
    setApiKey: (apiKey: string, context?: Context): Promise<void> => storeApiKey(deps, apiKey, context),
    destroy: (): void => cache.clear(),
  };
}
