import type { RawTerminal } from './raw-terminal.ts';
import { readVisibleLine } from './tty-input.ts';
import type { TextOutput } from '../types/cli.types.ts';
import { LAST_PIN_TRY_ANSWER, LAST_PIN_TRY_PROMPT, PIN_BLOCKED_MESSAGE } from './cli.constants.ts';

/** Terminal streams used for the check. */
interface PinTriesIo {
  readonly terminal: RawTerminal;
  readonly stderr: TextOutput;
}

/**
 * Runs right before the PIN prompt: prints the remaining PIN tries and, on the last try, requires the user to type
 * `yes` first, so a mistyped PIN does not block the card unnoticed. A blocked PIN is refused earlier, by the card
 * policy gate; it is refused here too, as a second line of defence.
 *
 * @param triesLeft - PW1 retry counter read from the card in this session.
 * @param io - Raw terminal and output.
 * @throws If the PIN is blocked, or on the last try if the answer is not `yes`; {@link InputCancelledError} on Ctrl+C
 * or Ctrl+D.
 */
export async function confirmPinTries(triesLeft: number, io: PinTriesIo): Promise<void> {
  io.stderr.write(`PIN tries left: ${triesLeft}\n`);
  if (triesLeft === 0) {
    throw new Error(PIN_BLOCKED_MESSAGE);
  }
  if (triesLeft > 1) {
    return;
  }
  const answer = await readVisibleLine(io.terminal, io.stderr, {
    prompt: LAST_PIN_TRY_PROMPT,
    label: 'Last PIN try confirmation',
    validAnswers: [LAST_PIN_TRY_ANSWER],
  });
  if (answer !== LAST_PIN_TRY_ANSWER) {
    throw new Error('PIN entry aborted by user');
  }
}
