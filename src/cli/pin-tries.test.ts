import { describe, expect, test as it } from 'bun:test';
import { confirmPinTries } from '#src/cli/pin-tries.ts';
import { RawTerminal } from '#src/cli/raw-terminal.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { InputCancelledError } from '#src/cli/input-cancelled-error.ts';
import { fakePin } from '#src/testing/faker.ts';
import { asError } from '#src/testing/as-error.ts';
import { failureOf, runPrompt } from '#src/testing/prompt-run.ts';

const lastTryPrompt =
  'Only 1 PIN try left: a wrong PIN blocks the PIN. Type "yes" to enter the PIN (anything else aborts): ';

/**
 * Runs the PIN tries check with a scripted answer.
 *
 * @param {number} triesLeft - PIN tries the card reports.
 * @param {string} [answer] - What the user types at the last-try prompt.
 *
 * @returns {Promise<{ outcome: unknown; screen: string }>} `proceed` or the error, and everything shown.
 */
async function check(triesLeft: number, answer?: string): Promise<{ outcome: unknown; screen: string }> {
  const terminal = new FakeTerminal();
  if (answer !== undefined) {
    terminal.willType(answer);
  }
  const raw = RawTerminal.open(terminal, { onInterrupt: () => undefined, drainMs: 0 });
  const outcome = await confirmPinTries(triesLeft, { terminal: raw, stderr: terminal.screen }).then(
    () => 'proceed',
    (error: unknown) => error,
  );
  raw.close();
  return { outcome, screen: terminal.screen.text };
}

describe('confirmPinTries', () => {
  it.each([2, 3, 15])('prints the %d tries left and proceeds without asking', async (triesLeft) => {
    const { outcome, screen } = await check(triesLeft);
    expect(outcome).toBe('proceed');
    expect(screen).toBe(`PIN tries left: ${triesLeft}\n`);
  });

  it('refuses a blocked PIN (0 tries left) without prompting', async () => {
    const { outcome, screen } = await check(0);
    expect(asError(outcome).message).toBe(
      'The user PIN is blocked; unblock it with the reset code or admin PIN (outside this tool)',
    );
    expect(screen).toBe('PIN tries left: 0\n');
  });

  it('asks for "yes" when only one try is left, and proceeds on it', async () => {
    const { outcome, screen } = await check(1, 'yes\r');
    expect(outcome).toBe('proceed');
    expect(screen).toBe(`PIN tries left: 1\n${lastTryPrompt}yes\n`);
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
    expect(screen).toEndWith(`${lastTryPrompt}${echo}\n`);
  });

  it('cancels on Ctrl+C at the extra prompt', async () => {
    const { outcome } = await check(1, '\u0003');
    expect(outcome).toBeInstanceOf(InputCancelledError);
  });

  it('words the admin PIN check for the admin PIN', async () => {
    const proceed = await runPrompt([], (io) => confirmPinTries(2, io, 'admin'));
    expect(proceed.screen).toBe('Admin PIN tries left: 2\n');
    const blocked = await runPrompt([], (io) => confirmPinTries(0, io, 'admin'));
    expect(asError(failureOf(blocked)).message).toBe(
      'The admin PIN is blocked; the card can only be reset (outside this tool)',
    );
    const last = await runPrompt(['yes\r'], (io) => confirmPinTries(1, io, 'admin'));
    expect(last.screen).toContain('Only 1 admin PIN try left: a wrong PIN blocks the admin PIN.');
  });
});
