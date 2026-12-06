import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { EMOJI } from '#src/terminal/style.constants.ts';
import { askSettings } from '#src/features/setup/setup-choices.ts';
import type { TouchPolicy } from '#src/protocol/openpgp/card.types.ts';
import { fakeKdfOn, fakeCardInfo } from '#src/testing/fake-card-info.ts';
import { InputCancelledError } from '#src/terminal/input-cancelled-error.ts';
import { failureOf, runPrompt, successOf } from '#src/testing/prompt-run.ts';
import {
  KDF_ALREADY_ON,
  KDF_WILL_BE_ON,
  TOUCH_ALREADY_FIXED,
  TOUCH_WILL_BE_FIXED,
} from '#src/features/setup/setup.constants.ts';

describe('askSettings', () => {
  it('asks only the PIN once on a fresh card, and turns on the KDF and the touch policy without asking', async () => {
    const result = await runPrompt(['\r'], (io) => askSettings(fakeCardInfo(), io));
    expect(successOf(result)).toEqual({ enableKdf: true, setTouchFixed: true, setPinOnce: false });
    expect(result.screen).toContain(`${EMOJI.success} ${KDF_WILL_BE_ON}\n`);
    expect(result.screen).toContain(`${EMOJI.success} ${TOUCH_WILL_BE_FIXED}\n`);
    expect(result.screen.match(/\(y\/N\)/gu)).toHaveLength(1);
    expect(result.screen).not.toContain('already on');
  });

  it('explains each setting', async () => {
    const result = await runPrompt(['\r'], (io) => askSettings(fakeCardInfo(), io));
    expect(result.screen).toContain('both PINs must be set again');
    expect(result.screen).toContain('cannot be turned off again without deleting the key');
    expect(result.screen).toContain('one signature only');
  });

  it('asks nothing on a configured card and says each setting is already on', async () => {
    const info = fakeCardInfo({
      kdf: fakeKdfOn(),
      signatureTouchPolicy: 'fixed',
      pinValidForMultipleSignatures: false,
    });
    const result = await runPrompt([], (io) => askSettings(info, io));
    expect(successOf(result)).toEqual({ enableKdf: false, setTouchFixed: false, setPinOnce: false });
    expect(result.screen.match(/already on/gu)).toHaveLength(2);
    expect(result.screen).toContain(`${EMOJI.success} ${TOUCH_ALREADY_FIXED}\n`);
    expect(result.screen).not.toContain('(y/N)');
  });

  it('asks nothing about the KDF when it is already on', async () => {
    const info = fakeCardInfo({ kdf: fakeKdfOn() });
    const result = await runPrompt(['y\r'], (io) => askSettings(info, io));
    expect(successOf(result)).toEqual({ enableKdf: false, setTouchFixed: true, setPinOnce: true });
    expect(result.screen).toContain(`${EMOJI.success} ${KDF_ALREADY_ON}\n`);
  });

  it('sets the touch policy to fixed whenever the card does not have fixed', async () => {
    const touch = faker.helpers.arrayElement<TouchPolicy>(['off', 'on', 'cached', 'cached-fixed', 'unknown']);
    const info = fakeCardInfo({ signatureTouchPolicy: touch });
    const result = await runPrompt(['n\r'], (io) => askSettings(info, io));
    expect(successOf(result).setTouchFixed).toBe(true);
  });

  it('cancels on Ctrl+C', async () => {
    const result = await runPrompt(['\u0003'], (io) => askSettings(fakeCardInfo(), io));
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
  });
});
