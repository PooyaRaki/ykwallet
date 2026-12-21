import { fakePin } from '#src/testing/faker.ts';
import { asError } from '#src/testing/as-error.ts';
import { expect, describe, test as it } from 'vitest';
import { fakeCard } from '#src/testing/fake-card.ts';
import { pinEntryOf } from '#src/testing/pin-entry-of.ts';
import { resultOrError } from '#src/testing/result-or-error.ts';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import { verifyTypedPin } from '#src/core/card/pin-verification.ts';
import { FAKE_PIN_TRIES } from '#src/testing/testing.constants.ts';
import { verifyUserPin } from '#src/core/openpgp/openpgp-commands.ts';

describe('verifyTypedPin', () => {
  it('stops after the tries it started with when a card never counts down, zeroing every PIN', async () => {
    const card = fakeCard({ verifyResponse: '69 82' });
    const pins: Buffer[] = [];
    const entry = pinEntryOf(() => {
      const pin = Buffer.from(fakePin());
      pins.push(pin);
      return Promise.resolve(pin);
    });

    const outcome = await resultOrError(
      verifyTypedPin(card.transmit, entry, (pin) => verifyUserPin(card.transmit, pin, card.kdf)),
    );

    expect(asError(outcome).message).toBe(CARD_MESSAGES.pinBlocked);
    expect(card.verifiedPins).toHaveLength(FAKE_PIN_TRIES);
    expect(pins.every((pin) => pin.every((byte) => byte === 0))).toBe(true);
  });
});
