import { fakePin } from '#src/testing/faker.ts';
import { asError } from '#src/testing/as-error.ts';
import { expect, describe, test as it } from 'vitest';
import { runPrompt } from '#src/testing/prompt-run.ts';
import { EMOJI } from '#src/terminal/style.constants.ts';
import { visiblePrompt } from '#src/testing/screen-text.ts';
import { confirmPinTries } from '#src/features/common/pin-tries.ts';
import type { PinReference } from '#src/protocol/openpgp/card.types.ts';
import { InputCancelledError } from '#src/terminal/input-cancelled-error.ts';

const lastTryPrompt =
  'Only 1 PIN try left: a wrong PIN blocks the PIN. Type "yes" to enter the PIN (anything else aborts): ';

/**
 * Runs the PIN tries check with a scripted answer.
 *
 * @param {number} triesLeft - PIN tries the card reports.
 * @param {string} [answer] - What the user types at the last-try prompt.
 * @param {PinReference} [reference] - Which PIN the tries belong to (default `user`).
 *
 * @returns {Promise<{ outcome: unknown; screen: string }>} `proceed` or the error, and everything shown.
 */
async function check(
  triesLeft: number,
  answer?: string,
  reference?: PinReference,
): Promise<{ outcome: unknown; screen: string }> {
  const { settled, screen } = await runPrompt(answer === undefined ? [] : [answer], (io) =>
    confirmPinTries(triesLeft, io, reference),
  );
  return { outcome: settled.status === 'fulfilled' ? 'proceed' : settled.reason, screen };
}

describe('confirmPinTries', () => {
  it.each([2, 3, 15])('prints the %d tries left and proceeds without asking', async (triesLeft) => {
    const { outcome, screen } = await check(triesLeft);
    expect(outcome).toBe('proceed');
    expect(screen).toBe(`${EMOJI.tries} PIN tries left: ${triesLeft}\n`);
  });

  it('refuses a blocked PIN (0 tries left) without prompting', async () => {
    const { outcome, screen } = await check(0);
    expect(asError(outcome).message).toBe(
      'The user PIN is blocked; unblock it with the reset code or admin PIN (outside this tool)',
    );
    expect(screen).toBe(`${EMOJI.tries} PIN tries left: 0\n`);
  });

  it('asks for "yes" when only one try is left, and proceeds on it', async () => {
    const { outcome, screen } = await check(1, 'yes\r');
    expect(outcome).toBe('proceed');
    expect(screen).toBe(`${EMOJI.tries} PIN tries left: 1\n${visiblePrompt(lastTryPrompt)}yes\n`);
  });

  it.each(['y', 'ye', ''])('aborts on %p when only one try is left', async (answer) => {
    const { outcome } = await check(1, `${answer}\r`);
    expect(asError(outcome).message).toBe('PIN entry aborted by user');
  });

  const pin = fakePin();
  it.each([
    [pin, '*'.repeat(pin.length)],
    ['YES', '***'],
    ['no', '**'],
  ])('masks and rejects %p (not a prefix of "yes")', async (typed, echo) => {
    const { outcome, screen } = await check(1, `${typed}\r`);
    expect(asError(outcome).message).toBe('Invalid Last PIN try confirmation: not an accepted answer');
    expect(screen).toEndWith(`${visiblePrompt(lastTryPrompt)}${echo}\n`);
  });

  it('cancels on Ctrl+C at the extra prompt', async () => {
    const { outcome } = await check(1, '\u0003');
    expect(outcome).toBeInstanceOf(InputCancelledError);
  });

  it('words the admin PIN check for the admin PIN', async () => {
    const proceed = await check(2, undefined, 'admin');
    expect(proceed.screen).toBe(`${EMOJI.tries} Admin PIN tries left: 2\n`);
    const blocked = await check(0, undefined, 'admin');
    expect(asError(blocked.outcome).message).toBe(
      'The admin PIN is blocked; the card can only be reset (outside this tool)',
    );
    const last = await check(1, 'yes\r', 'admin');
    expect(last.outcome).toBe('proceed');
    expect(last.screen).toContain('Only 1 admin PIN try left: a wrong PIN blocks the admin PIN.');
  });
});
