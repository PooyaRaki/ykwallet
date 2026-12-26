import { fakeConfig } from '#src/testing/fake-config.ts';
import { fakeChainId, fakeServiceUrl } from '#src/testing/faker.ts';
import type { FakeConfigKeySlot } from '#src/testing/fake-config-key-slot.ts';
import type { FakeConfig, FakeConfigSettings } from '#src/testing/fake-services.types.ts';

/**
 * A configuration with every setting filled in.
 *
 * @returns {FakeConfigSettings} The settings.
 */
export function fakeConfigSettings(): FakeConfigSettings {
  return {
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
 * @returns {{ files: FakeConfig; slot: FakeConfigKeySlot; settings: FakeConfigSettings }} The files, the card, and
 * the settings encrypted.
 */
export function encryptedRun(environment?: FakeConfig['sources']['environment']): {
  files: FakeConfig;
  slot: FakeConfigKeySlot;
  settings: FakeConfigSettings;
} {
  const settings = fakeConfigSettings();
  const files = fakeConfig({ config: settings, environment: environment ?? {} });
  return { files, slot: files.slot, settings };
}
