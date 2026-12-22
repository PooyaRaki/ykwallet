import { randomBytes } from 'node:crypto';
import { fakeConfig } from '#src/testing/fake-config.ts';
import { fakeChainId, fakeServiceUrl } from '#src/testing/faker.ts';
import type { ConfigModule } from '#src/core/config/config.types.ts';
import { createConfigModule } from '#src/core/config/config.module.ts';
import type { FakeConfigKeyStore } from '#src/testing/fake-config-key-store.ts';
import type { FakeConfig, FakeConfigSettings } from '#src/testing/fake-services.types.ts';

/**
 * One run of the tool: a config module over the given files and card.
 *
 * @param {FakeConfig} files - The configuration files.
 * @param {FakeConfigKeyStore} store - The card.
 *
 * @returns {ConfigModule<undefined>} The module, as the run would build it.
 */
export function configRun(files: FakeConfig, store: FakeConfigKeyStore): ConfigModule<undefined> {
  return createConfigModule(files.sources, store, randomBytes);
}

/**
 * A configuration with every setting filled in.
 *
 * @returns {FakeConfigSettings} The settings.
 */
export function fakeConfigSettings(): FakeConfigSettings {
  return {
    mode: 'online',
    txServices: { [String(fakeChainId())]: fakeServiceUrl() },
    queueService: fakeServiceUrl(),
    bitcoin: { network: 'signet', esplora: { mainnet: fakeServiceUrl(), signet: fakeServiceUrl() } },
  };
}

/**
 * An encrypted configuration file with random settings, and the card that holds its key.
 *
 * @param {Partial<FakeConfig['sources']['environment']>} [environment] - The process environment.
 *
 * @returns {{ files: FakeConfig; store: FakeConfigKeyStore; settings: FakeConfigSettings }} The files, the card, and
 * the settings encrypted.
 */
export function encryptedRun(environment?: FakeConfig['sources']['environment']): {
  files: FakeConfig;
  store: FakeConfigKeyStore;
  settings: FakeConfigSettings;
} {
  const settings = fakeConfigSettings();
  const files = fakeConfig({ config: settings, environment: environment ?? {} });
  return { files, store: files.store, settings };
}
