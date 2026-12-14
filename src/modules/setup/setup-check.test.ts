import { hexBytes } from '#src/testing/hex-bytes.ts';
import { expect, describe, test as it } from 'vitest';
import { addressOf } from '#src/testing/address-of.ts';
import { createKdfDo } from '#src/core/openpgp/kdf.ts';
import { checkSetup } from '#src/modules/setup/setup-check.ts';
import { fakeSetupCard } from '#src/testing/fake-setup-card.ts';
import { fakeDerivedKey } from '#src/testing/fake-setup-plan.ts';
import type { SettingsPlan } from '#src/modules/setup/setup.types.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { KEY_ONLY_CHECK } from '#src/modules/setup/setup.constants.ts';
import type { FakeSetupCardOptions } from '#src/testing/testing.types.ts';
import { fakeBytes, fakeAddress, fakePublicKey } from '#src/testing/faker.ts';

const ALL_ON: SettingsPlan = { enableKdf: true, setTouchFixed: true, setPinOnce: true };

/**
 * Card options with every setting on.
 *
 * @returns {FakeSetupCardOptions} KDF, touch `fixed` and PIN valid once.
 */
function allOn(): FakeSetupCardOptions {
  return { kdfDo: createKdfDo(fakeBytes).encoded, uif: hexBytes('02 20'), pinOnce: true };
}

describe('checkSetup', () => {
  it('accepts a card whose key and settings match the plan, with no policy gap', async () => {
    const { publicKey } = fakeDerivedKey();
    const address = addressOf(publicKey);
    const card = fakeSetupCard({ ...allOn(), publicKey });
    expect(await checkSetup(card.transmit, address, ALL_ON, 'seed')).toStrictEqual({
      settingOff: undefined,
      policyGaps: [],
    });
  });

  it('refuses a key on the card with another address', async () => {
    const card = fakeSetupCard({ ...allOn(), publicKey: fakePublicKey() });
    await expect(checkSetup(card.transmit, fakeAddress(), ALL_ON, 'seed')).rejects.toThrow(
      SETUP_MESSAGES.keyMismatch.seed,
    );
  });

  it('refuses a card that reads back another key than the one in its slot', async () => {
    const { publicKey } = fakeDerivedKey();
    const address = addressOf(publicKey);
    const card = fakeSetupCard({ ...allOn(), publicKey, readBackPublicKey: fakePublicKey() });
    await expect(checkSetup(card.transmit, address, ALL_ON, 'seed')).rejects.toThrow(SETUP_MESSAGES.keyMismatch.seed);
  });

  it.each([
    [SETUP_MESSAGES.writeStep.kdf.name, { uif: hexBytes('02 20'), pinOnce: true }],
    [
      SETUP_MESSAGES.writeStep.touch.name,
      { kdfDo: createKdfDo(fakeBytes).encoded, uif: hexBytes('01 20'), pinOnce: true },
    ],
    [SETUP_MESSAGES.writeStep.pinOnce.name, { kdfDo: createKdfDo(fakeBytes).encoded, uif: hexBytes('02 20') }],
  ])('names a chosen setting that is not on (%s), without throwing', async (name, options) => {
    const { publicKey } = fakeDerivedKey();
    const address = addressOf(publicKey);
    const card = fakeSetupCard({ ...options, publicKey });
    expect(await checkSetup(card.transmit, address, ALL_ON, 'seed')).toMatchObject({ settingOff: name });
  });

  it('does not require a setting that was not chosen, and lists the sign policy gaps the card has', async () => {
    const { publicKey } = fakeDerivedKey();
    const address = addressOf(publicKey);
    const card = fakeSetupCard({ publicKey });
    const result = await checkSetup(card.transmit, address, KEY_ONLY_CHECK, 'seed');
    expect(result.settingOff).toBeUndefined();
    expect(result.policyGaps).toHaveLength(3);
  });
});

describe('checkSetup when the key reads back as another one', () => {
  it('names the restore case, without telling to destroy the paper, when a restored key reads back as another one', async () => {
    const card = fakeSetupCard({ ...allOn(), publicKey: fakePublicKey() });
    await expect(checkSetup(card.transmit, fakeAddress(), ALL_ON, 'restore')).rejects.toThrow(
      SETUP_MESSAGES.keyMismatch.restore,
    );
    expect(SETUP_MESSAGES.keyMismatch.restore).not.toContain('Destroy');
  });

  it('names the card case when a key generated on the card reads back as another one', async () => {
    const card = fakeSetupCard({ ...allOn(), publicKey: fakePublicKey() });
    await expect(checkSetup(card.transmit, fakeAddress(), ALL_ON, 'card')).rejects.toThrow(
      SETUP_MESSAGES.keyMismatch.card,
    );
  });
});
