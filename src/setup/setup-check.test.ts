import { describe, expect, test as it } from 'bun:test';
import { createKdfDo } from '#src/openpgp/kdf.ts';
import { checkSetup } from '#src/setup/setup-check.ts';
import { KEY_MISMATCH_MESSAGE, WRITE_STEP } from '#src/setup/setup.constants.ts';
import { fakeSetupCard } from '#src/testing/fake-setup-card.ts';
import { fakeAddress, fakeBytes, fakePublicKey } from '#src/testing/faker.ts';
import { fakeDerivedKey } from '#src/testing/fake-setup-plan.ts';
import { hexBytes } from '#src/testing/hex-bytes.ts';
import type { SettingsPlan } from '#src/types/setup.types.ts';
import type { FakeSetupCardOptions } from '#src/types/testing.types.ts';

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
  it('accepts a card whose key and settings match the plan', async () => {
    const { publicKey, address } = fakeDerivedKey();
    const card = fakeSetupCard({ ...allOn(), publicKey });
    await expect(checkSetup(card.transmit, address, ALL_ON)).resolves.toBeUndefined();
  });

  it('refuses a key on the card with another address', async () => {
    const card = fakeSetupCard({ ...allOn(), publicKey: fakePublicKey() });
    await expect(checkSetup(card.transmit, fakeAddress(), ALL_ON)).rejects.toThrow(KEY_MISMATCH_MESSAGE);
  });

  it('refuses a card that reads back another key than the one in its slot', async () => {
    const { publicKey, address } = fakeDerivedKey();
    const card = fakeSetupCard({ ...allOn(), publicKey, readBackPublicKey: fakePublicKey() });
    await expect(checkSetup(card.transmit, address, ALL_ON)).rejects.toThrow(KEY_MISMATCH_MESSAGE);
  });

  it.each([
    [WRITE_STEP.kdf.name, { uif: hexBytes('02 20'), pinOnce: true }],
    [WRITE_STEP.touch.name, { kdfDo: createKdfDo(fakeBytes).encoded, uif: hexBytes('01 20'), pinOnce: true }],
    [WRITE_STEP.pinOnce.name, { kdfDo: createKdfDo(fakeBytes).encoded, uif: hexBytes('02 20') }],
  ])('refuses a chosen setting that is not on (%s)', async (name, options) => {
    const { publicKey, address } = fakeDerivedKey();
    const card = fakeSetupCard({ ...options, publicKey });
    await expect(checkSetup(card.transmit, address, ALL_ON)).rejects.toThrow(name);
  });

  it('does not require a setting that was not chosen', async () => {
    const { publicKey, address } = fakeDerivedKey();
    const card = fakeSetupCard({ publicKey });
    const nothing = { enableKdf: false, setTouchFixed: false, setPinOnce: false };
    await expect(checkSetup(card.transmit, address, nothing)).resolves.toBeUndefined();
  });
});
