import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { fakeKdfOn, fakeCardInfo } from '#src/testing/faker.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { showSettings } from '#src/modules/setup/setup-choices.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';

describe('showSettings', () => {
  it('says every setting will be turned on, on a fresh card, without asking', () => {
    const stderr = new FakeOutput();
    showSettings(fakeCardInfo({ pinValidForMultipleSignatures: true }), stderr);
    const { kdfWillBeOn, pinsWillBeSet, touchWillBeFixed, pinOnceWillBeOn } = SETUP_MESSAGES;
    for (const line of [kdfWillBeOn, pinsWillBeSet, touchWillBeFixed, pinOnceWillBeOn]) {
      expect(stderr.text).toContain(`${EMOJI.success} ${line}\n`);
    }
    expect(stderr.text).not.toContain('(y/N)');
    expect(stderr.text).not.toContain('already on');
    expect(stderr.text).not.toContain(SETUP_MESSAGES.resettingCodeWillBeReplaced);
  });

  it('says a Resetting Code on the card will be replaced', () => {
    const stderr = new FakeOutput();
    showSettings(fakeCardInfo({ resettingCodeTriesLeft: faker.number.int({ min: 1, max: 3 }) }), stderr);
    expect(stderr.text).toContain(`${EMOJI.success} ${SETUP_MESSAGES.resettingCodeWillBeReplaced}\n`);
  });

  it('says on a configured card what is already on, and that touch and both PINs are set again', () => {
    const stderr = new FakeOutput();
    const info = fakeCardInfo({
      kdf: fakeKdfOn(),
      signatureTouchPolicy: 'fixed',
      authenticationTouchPolicy: 'fixed',
      pinValidForMultipleSignatures: false,
    });
    showSettings(info, stderr);
    const { kdfAlreadyOn, pinsWillBeSet, touchWillBeFixed, pinOnceAlreadyOn } = SETUP_MESSAGES;
    for (const line of [kdfAlreadyOn, pinsWillBeSet, touchWillBeFixed, pinOnceAlreadyOn]) {
      expect(stderr.text).toContain(`${EMOJI.success} ${line}\n`);
    }
  });
});
