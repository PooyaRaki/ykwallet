import { fakeSerial } from '#src/testing/faker.ts';
import { fakeCard } from '#src/testing/fake-card.ts';
import { fakeConfig } from '#src/testing/fake-config.ts';
import type { FakeCard } from '#src/testing/testing.types.ts';
import type { FakeConfig, FakeConfigOptions } from '#src/testing/fake-services.types.ts';

/**
 * An encrypted configuration and the card that holds its key.
 *
 * @param {FakeConfigOptions['config']} settings - What the configuration sets.
 *
 * @returns {{ card: FakeCard; config: FakeConfig }} The card and the configuration.
 */
export function configCard(settings: FakeConfigOptions['config']): { card: FakeCard; config: FakeConfig } {
  const serial = fakeSerial();
  const config = fakeConfig({ serial, config: settings });
  return { card: fakeCard({ serial, configKeyDo: config.slot.held() }), config };
}
