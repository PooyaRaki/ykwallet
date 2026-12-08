// What every command does around its own flow, written once: the raw terminal and the signal handlers around the
// interactive part, and one exit code for any outcome. Nest would call these an interceptor and an exception filter.
import { RawTerminal } from '#src/core/terminal/raw-terminal.ts';
import { EXIT_CODE } from '#src/core/terminal/terminal.constants.ts';
import { reportFailure } from '#src/core/terminal/report-failure.ts';
import { installSignalHandlers } from '#src/core/terminal/signal-guard.ts';
import type { CommandIo, TextOutput, InteractivePhase } from '#src/core/terminal/terminal.types.ts';

/**
 * Runs a command and turns how it ended into the exit code: an error becomes one `Error: …` line on stderr.
 *
 * @param {TextOutput} stderr - Where a failure is reported.
 * @param {() => Promise<void>} body - The command; it writes its own result.
 *
 * @returns {Promise<number>} 0 on success, 1 on any error or refusal, 130 if the user cancelled.
 */
export async function runCommand(stderr: TextOutput, body: () => Promise<void>): Promise<number> {
  try {
    await body();
    return EXIT_CODE.SUCCESS;
  } catch (error) {
    return reportFailure(error, stderr);
  }
}

/**
 * Runs the interactive part of a command with the terminal in raw mode (fails at once without a TTY) and the signal
 * handlers installed, and always removes both. Raw mode means type-ahead is never echoed nor taken as an answer, and
 * Ctrl+C outside a prompt raises SIGINT; SIGINT, SIGTERM and SIGHUP restore the terminal before exiting.
 *
 * @param {Pick<CommandIo, 'terminal' | 'signals'>} io - The terminal input and the process signals.
 * @param {(phase: InteractivePhase) => Promise<T>} body - The interactive part.
 *
 * @returns {Promise<T>} Whatever `body` returns.
 * @throws {Error} If stdin is not a terminal, or `body` fails.
 */
export async function withRawTerminal<T>(
  io: Pick<CommandIo, 'terminal' | 'signals'>,
  body: (phase: InteractivePhase) => Promise<T>,
): Promise<T> {
  const terminal = RawTerminal.open(io.terminal, { onInterrupt: (): unknown => io.signals.raise('SIGINT') });
  const signalHandlers = installSignalHandlers(io.signals, (): void => terminal.close());
  try {
    return await body({ terminal, signalHandlers });
  } finally {
    signalHandlers.remove();
    terminal.close();
  }
}
