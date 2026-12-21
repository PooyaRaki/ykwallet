import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { fakeKdfOn, fakeCardInfo } from '#src/testing/faker.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import type { TouchPolicy } from '#src/core/openpgp/openpgp.types.ts';
import { planSettings } from '#src/modules/setup/setup-choices.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';

describe('planSettings', () => {
  it('turns on the KDF, the touch policy and the PIN once on a fresh card, without asking', () => {
    const stderr = new FakeOutput();
    const plan = planSettings(fakeCardInfo({ pinValidForMultipleSignatures: true }), stderr);
    expect(plan).toStrictEqual({ enableKdf: true, setTouchFixed: true, setPinOnce: true });
    expect(stderr.text).toContain(`${EMOJI.success} ${SETUP_MESSAGES.kdfWillBeOn}\n`);
    expect(stderr.text).toContain(`${EMOJI.success} ${SETUP_MESSAGES.touchWillBeFixed}\n`);
    expect(stderr.text).toContain(`${EMOJI.success} ${SETUP_MESSAGES.pinOnceWillBeOn}\n`);
    expect(stderr.text).not.toContain('(y/N)');
    expect(stderr.text).not.toContain('already on');
  });

  it('explains each setting', () => {
    const stderr = new FakeOutput();
    planSettings(fakeCardInfo({ pinValidForMultipleSignatures: true }), stderr);
    expect(stderr.text).toContain('both PINs must be set again');
    expect(stderr.text).toContain('cannot be turned off again without deleting the key');
    expect(stderr.text).toContain('every signature asks for the PIN');
  });

  it('changes nothing on a configured card and says each setting is already on', () => {
    const info = fakeCardInfo({
      kdf: fakeKdfOn(),
      signatureTouchPolicy: 'fixed',
      authenticationTouchPolicy: 'fixed',
      pinValidForMultipleSignatures: false,
    });
    const stderr = new FakeOutput();
    expect(planSettings(info, stderr)).toStrictEqual({ enableKdf: false, setTouchFixed: false, setPinOnce: false });
    expect(stderr.text).toContain(`${EMOJI.success} ${SETUP_MESSAGES.kdfAlreadyOn}\n`);
    expect(stderr.text).toContain(`${EMOJI.success} ${SETUP_MESSAGES.touchAlreadyFixed}\n`);
    expect(stderr.text).toContain(`${EMOJI.success} ${SETUP_MESSAGES.pinOnceAlreadyOn}\n`);
  });

  it('leaves the KDF alone when it is already on', () => {
    const stderr = new FakeOutput();
    expect(planSettings(fakeCardInfo({ kdf: fakeKdfOn() }), stderr).enableKdf).toBe(false);
    expect(stderr.text).toContain(`${EMOJI.success} ${SETUP_MESSAGES.kdfAlreadyOn}\n`);
  });

  it('sets the touch policy to fixed whenever the card does not have fixed', () => {
    const touch = faker.helpers.arrayElement<TouchPolicy>(['off', 'on', 'cached', 'cached-fixed', 'unknown']);
    const info = fakeCardInfo({ signatureTouchPolicy: touch });
    expect(planSettings(info, new FakeOutput()).setTouchFixed).toBe(true);
  });

  it('sets touch fixed when only the auth slot is not fixed', () => {
    const touch = faker.helpers.arrayElement<TouchPolicy>(['off', 'on', 'cached', 'cached-fixed', 'unknown']);
    const info = fakeCardInfo({ signatureTouchPolicy: 'fixed', authenticationTouchPolicy: touch });
    const stderr = new FakeOutput();
    expect(planSettings(info, stderr).setTouchFixed).toBe(true);
    expect(stderr.text).toContain(`${EMOJI.success} ${SETUP_MESSAGES.touchWillBeFixed}\n`);
  });

  it('makes the PIN valid for one signature only when it is valid for several', () => {
    const isValidForSeveral = faker.datatype.boolean();
    const info = fakeCardInfo({ pinValidForMultipleSignatures: isValidForSeveral });
    expect(planSettings(info, new FakeOutput()).setPinOnce).toBe(isValidForSeveral);
  });
});
