import { randomBytes } from 'node:crypto';
import { fakeConfig } from '#src/testing/fake-config.ts';
import { fakeChainId, fakeServiceUrl } from '#src/testing/faker.ts';
import type { ConfigModule } from '#src/core/config/config.types.ts';
import type { FakeConfig } from '#src/testing/fake-services.types.ts';
import { createConfigModule } from '#src/core/config/config.module.ts';
import { FakeConfigKeyStore } from '#src/testing/fake-config-key-store.ts';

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
 * @returns {{ mode: 'online'; txServices: Record<string, string>; queueService: string }} The settings.
 */
export function fakeConfigSettings(): { mode: 'online'; txServices: Record<string, string>; queueService: string } {
  return { mode: 'online', txServices: { [String(fakeChainId())]: fakeServiceUrl() }, queueService: fakeServiceUrl() };
}

/**
 * A plain configuration file with random settings, and a card, encrypted together.
 *
 * @param {Partial<FakeConfig['sources']['environment']>} [environment] - The process environment.
 *
 * @returns {Promise<{ files: FakeConfig; store: FakeConfigKeyStore; settings: ReturnType<typeof fakeConfigSettings> }>}
 * The files, the card, and the settings encrypted.
 */
export async function encryptedRun(
  environment?: FakeConfig['sources']['environment'],
): Promise<{ files: FakeConfig; store: FakeConfigKeyStore; settings: ReturnType<typeof fakeConfigSettings> }> {
  const settings = fakeConfigSettings();
  const files = fakeConfig({ config: settings, environment: environment ?? {} });
  const store = new FakeConfigKeyStore();
  await configRun(files, store).encrypt();
  return { files, store, settings };
}
