import { faker } from '@faker-js/faker';
import { randomBytes } from 'node:crypto';
import { fakeConfig } from '#src/testing/fake-config.ts';
import { LOCALES } from '#src/shared/i18n/i18n.constants.ts';
import { fakeChainId, fakeServiceUrl } from '#src/testing/faker.ts';
import type { ConfigModule } from '#src/core/config/config.types.ts';
import { createConfigModule } from '#src/core/config/config.module.ts';
import { FakeConfigKeyStore } from '#src/testing/fake-config-key-store.ts';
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
 * A plain configuration with every setting filled in.
 *
 * @returns {FakeConfigSettings} The settings.
 */
export function fakeConfigSettings(): FakeConfigSettings {
  return {
    language: faker.helpers.arrayElement(LOCALES),
    mode: 'online',
    txServices: { [String(fakeChainId())]: fakeServiceUrl() },
    queueService: fakeServiceUrl(),
    bitcoin: { network: 'signet', esplora: { mainnet: fakeServiceUrl(), signet: fakeServiceUrl() } },
  };
}

/**
 * A plain configuration file with random settings, and a card, encrypted together.
 *
 * @param {Partial<FakeConfig['sources']['environment']>} [environment] - The process environment.
 *
 * @returns {Promise<{ files: FakeConfig; store: FakeConfigKeyStore; settings: FakeConfigSettings }>}
 * The files, the card, and the settings encrypted.
 */
export async function encryptedRun(
  environment?: FakeConfig['sources']['environment'],
): Promise<{ files: FakeConfig; store: FakeConfigKeyStore; settings: FakeConfigSettings }> {
  const settings = fakeConfigSettings();
  const files = fakeConfig({ config: settings, environment: environment ?? {} });
  const store = new FakeConfigKeyStore();
  await configRun(files, store).encrypt();
  return { files, store, settings };
}
