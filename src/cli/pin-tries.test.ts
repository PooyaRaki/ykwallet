import { describe, expect, test as it } from 'bun:test';
import { confirmPinTries } from './pin-tries.ts';
import { RawTerminal } from './raw-terminal.ts';
import { FakeTerminal } from '../testing/fake-terminal.ts';
import { InputCancelledError } from './input-cancelled-error.ts';

const lastTryPrompt =
  'Only 1 PIN try left: a wrong PIN blocks the PIN. Type "yes" to enter the PIN (anything else aborts): ';

/**
 * Runs the PIN tries check with a scripted answer.
 *
 * @param triesLeft - PW1 retry counter.
 * @param answer - Keystrokes typed at the extra prompt, if one is expected.
 * @returns The outcome and the screen.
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
    expect((outcome as Error).message).toBe(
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
    expect((outcome as Error).message).toBe('PIN entry aborted by user');
  });

  it.each([
    ['123456', '******'],
    ['YES', '***'],
    ['no', '**'],
  ])('masks and rejects %p (not a prefix of "yes")', async (typed, echo) => {
    const { outcome, screen } = await check(1, `${typed}\r`);
    expect((outcome as Error).message).toBe('Invalid Last PIN try confirmation: not an accepted answer');
    expect(screen).toEndWith(`${lastTryPrompt}${echo}\n`);
  });

  it('cancels on Ctrl+C at the extra prompt', async () => {
    const { outcome } = await check(1, '\u0003');
    expect(outcome).toBeInstanceOf(InputCancelledError);
  });
});
