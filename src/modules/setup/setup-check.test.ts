import type { Address } from 'viem';
import { hexBytes } from '#src/testing/hex-bytes.ts';
import { expect, describe, test as it } from 'vitest';
import { addressOf } from '#src/testing/address-of.ts';
import { createKdfDo } from '#src/core/openpgp/kdf.ts';
import { checkSetup } from '#src/modules/setup/setup-check.ts';
import { fakeSetupCard } from '#src/testing/fake-setup-card.ts';
import { fakeDerivedKey } from '#src/testing/fake-setup-plan.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { fakeBytes, fakeAddress, fakePublicKey } from '#src/testing/faker.ts';
import type { FakeSetupCard, FakeSetupCardOptions } from '#src/testing/testing.types.ts';

/**
 * Card options with every setting on.
 *
 * @returns {FakeSetupCardOptions} KDF, touch `fixed` and PIN valid once.
 */
function allOn(): FakeSetupCardOptions {
  return { kdfDo: createKdfDo(fakeBytes).encoded, uif: hexBytes('02 20'), authUif: hexBytes('02 20'), pinOnce: true };
}

/**
 * A fake setup card holding an Ethereum and a Bitcoin key, and what `checkSetup` expects of it.
 *
 * @param {FakeSetupCardOptions} [options] - The card's other options.
 *
 * @returns {{ card: FakeSetupCard; expected: { ethereum: Address; bitcoin: Buffer } }} The card and its two keys.
 */
function cardWithKeys(options: FakeSetupCardOptions = {}): {
  card: FakeSetupCard;
  expected: { ethereum: Address; bitcoin: Buffer };
} {
  const ethereum = fakeDerivedKey().publicKey;
  const bitcoin = fakeDerivedKey().publicKey;
  const card = fakeSetupCard({ ...options, publicKey: ethereum, authPublicKey: bitcoin });
  return { card, expected: { ethereum: addressOf(ethereum), bitcoin } };
}

describe('checkSetup', () => {
  it('accepts a card whose keys match and whose security settings are all on', async () => {
    const { card, expected } = cardWithKeys(allOn());
    await expect(checkSetup(card.transmit, expected, 'seed')).resolves.toBeUndefined();
  });

  it('refuses a key on the card with another address', async () => {
    const { card, expected } = cardWithKeys(allOn());
    await expect(checkSetup(card.transmit, { ...expected, ethereum: fakeAddress() }, 'seed')).rejects.toThrow(
      SETUP_MESSAGES.keyMismatch.seed,
    );
  });

  it('refuses a card that reads back another key than the one in its slot', async () => {
    const { card, expected } = cardWithKeys({ ...allOn(), readBackPublicKey: fakePublicKey() });
    await expect(checkSetup(card.transmit, expected, 'seed')).rejects.toThrow(SETUP_MESSAGES.keyMismatch.seed);
  });

  it('refuses when the authentication key is not the derived one', async () => {
    const { card, expected } = cardWithKeys({ ...allOn(), readBackAuthPublicKey: fakePublicKey() });
    await expect(checkSetup(card.transmit, expected, 'seed')).rejects.toThrow(SETUP_MESSAGES.keyMismatch.seed);
  });

  it.each([
    [SETUP_MESSAGES.writeStep.kdf.name, { uif: hexBytes('02 20'), authUif: hexBytes('02 20'), pinOnce: true }],
    [SETUP_MESSAGES.writeStep.touch.name, { ...allOn(), uif: hexBytes('01 20') }],
    [SETUP_MESSAGES.writeStep.authTouch.name, { ...allOn(), authUif: hexBytes('01 20') }],
    [SETUP_MESSAGES.writeStep.pinOnce.name, { ...allOn(), pinOnce: false }],
  ])('refuses a card with a security setting off, naming it (%s)', async (name, options) => {
    const { card, expected } = cardWithKeys(options);
    await expect(checkSetup(card.transmit, expected, 'seed')).rejects.toThrow(SETUP_MESSAGES.settingNotOn(name));
  });
});

describe('checkSetup when the key reads back as another one', () => {
  it('names the restore case, without telling to destroy the paper, when a restored key reads back as another one', async () => {
    const { card, expected } = cardWithKeys(allOn());
    await expect(checkSetup(card.transmit, { ...expected, ethereum: fakeAddress() }, 'restore')).rejects.toThrow(
      SETUP_MESSAGES.keyMismatch.restore,
    );
    expect(SETUP_MESSAGES.keyMismatch.restore).not.toContain('Destroy');
  });

  it('names the card case when a key generated on the card reads back as another one', async () => {
    const { card, expected } = cardWithKeys(allOn());
    await expect(checkSetup(card.transmit, { ...expected, bitcoin: fakePublicKey() }, 'card')).rejects.toThrow(
      SETUP_MESSAGES.keyMismatch.card,
    );
  });
});
