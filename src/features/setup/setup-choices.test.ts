import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'bun:test';
import { askSettings } from '#src/features/setup/setup-choices.ts';
import type { TouchPolicy } from '#src/protocol/openpgp/card.types.ts';
import { fakeKdfOn, fakeCardInfo } from '#src/testing/fake-card-info.ts';
import { InputCancelledError } from '#src/terminal/input-cancelled-error.ts';
import { failureOf, runPrompt, successOf } from '#src/testing/prompt-run.ts';

describe('askSettings', () => {
  it('asks all three on a fresh card and returns the answers', async () => {
    const result = await runPrompt(['y\r', 'n\r', '\r'], (io) => askSettings(fakeCardInfo(), io));
    expect(successOf(result)).toEqual({ enableKdf: true, setTouchFixed: false, setPinOnce: false });
    expect(result.screen).toContain('(y/N): y\n');
    expect(result.screen).not.toContain('already on');
  });

  it('explains each setting', async () => {
    const result = await runPrompt(['\r', '\r', '\r'], (io) => askSettings(fakeCardInfo(), io));
    expect(result.screen).toContain('before it crosses USB');
    expect(result.screen).toContain('cannot be turned off again without deleting the key');
    expect(result.screen).toContain('one signature only');
  });

  it.each<TouchPolicy>(['on', 'fixed'])(
    'asks nothing on a configured card (touch %p) and says already on',
    async (touch) => {
      const info = fakeCardInfo({
        kdf: fakeKdfOn(),
        signatureTouchPolicy: touch,
        pinValidForMultipleSignatures: false,
      });
      const result = await runPrompt([], (io) => askSettings(info, io));
      expect(successOf(result)).toEqual({ enableKdf: false, setTouchFixed: false, setPinOnce: false });
      expect(result.screen.match(/already on/gu)).toHaveLength(3);
      expect(result.screen).not.toContain('(y/N)');
    },
  );

  it('asks only for what is still off', async () => {
    const info = fakeCardInfo({ kdf: fakeKdfOn() });
    const result = await runPrompt(['y\r', 'y\r'], (io) => askSettings(info, io));
    expect(successOf(result)).toEqual({ enableKdf: false, setTouchFixed: true, setPinOnce: true });
    expect(result.screen.match(/already on/gu)).toHaveLength(1);
  });

  it('treats a card with touch off or cached as not satisfied', async () => {
    const touch = faker.helpers.arrayElement<TouchPolicy>(['off', 'cached', 'cached-fixed']);
    const info = fakeCardInfo({ signatureTouchPolicy: touch });
    const result = await runPrompt(['n\r', 'y\r', 'n\r'], (io) => askSettings(info, io));
    expect(successOf(result).setTouchFixed).toBe(true);
  });

  it('cancels on Ctrl+C', async () => {
    const result = await runPrompt(['\u0003'], (io) => askSettings(fakeCardInfo(), io));
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
  });
});
