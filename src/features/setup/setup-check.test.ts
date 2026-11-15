import { hexBytes } from '#src/testing/hex-bytes.ts';
import { addressOf } from '#src/testing/address-of.ts';
import { expect, describe, test as it } from 'bun:test';
import { createKdfDo } from '#src/protocol/openpgp/kdf.ts';
import { checkSetup } from '#src/features/setup/setup-check.ts';
import { fakeSetupCard } from '#src/testing/fake-setup-card.ts';
import { fakeDerivedKey } from '#src/testing/fake-setup-plan.ts';
import type { SettingsPlan } from '#src/features/setup/setup.types.ts';
import type { FakeSetupCardOptions } from '#src/testing/testing.types.ts';
import { fakeBytes, fakeAddress, fakePublicKey } from '#src/testing/faker.ts';
import { WRITE_STEP, KEY_ONLY_CHECK, KEY_MISMATCH_MESSAGE } from '#src/features/setup/setup.constants.ts';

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
    expect(await checkSetup(card.transmit, address, ALL_ON, 'seed')).toEqual({ settingOff: undefined, policyGaps: [] });
  });

  it('refuses a key on the card with another address', async () => {
    const card = fakeSetupCard({ ...allOn(), publicKey: fakePublicKey() });
    await expect(checkSetup(card.transmit, fakeAddress(), ALL_ON, 'seed')).rejects.toThrow(KEY_MISMATCH_MESSAGE.seed);
  });

  it('refuses a card that reads back another key than the one in its slot', async () => {
    const { publicKey } = fakeDerivedKey();
    const address = addressOf(publicKey);
    const card = fakeSetupCard({ ...allOn(), publicKey, readBackPublicKey: fakePublicKey() });
    await expect(checkSetup(card.transmit, address, ALL_ON, 'seed')).rejects.toThrow(KEY_MISMATCH_MESSAGE.seed);
  });

  it.each([
    [WRITE_STEP.kdf.name, { uif: hexBytes('02 20'), pinOnce: true }],
    [WRITE_STEP.touch.name, { kdfDo: createKdfDo(fakeBytes).encoded, uif: hexBytes('01 20'), pinOnce: true }],
    [WRITE_STEP.pinOnce.name, { kdfDo: createKdfDo(fakeBytes).encoded, uif: hexBytes('02 20') }],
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
    expect(result.policyGaps).toHaveLength(2);
  });

  it('names the card case when a key generated on the card reads back as another one', async () => {
    const card = fakeSetupCard({ ...allOn(), publicKey: fakePublicKey() });
    await expect(checkSetup(card.transmit, fakeAddress(), ALL_ON, 'card')).rejects.toThrow(KEY_MISMATCH_MESSAGE.card);
  });
});
