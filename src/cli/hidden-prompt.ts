import process from 'node:process';
import { Writable } from 'node:stream';
import { createInterface } from 'node:readline/promises';

/** An output stream that forwards to stdout until muted. */
interface MutableOutput {
  /** Stream to hand to readline as its output. */
  readonly stream: Writable;
  /** Stops forwarding anything written from now on. */
  readonly mute: () => void;
}

/**
 * Creates a stdout proxy that can be muted, so readline stops echoing typed characters.
 *
 * @returns The proxy stream and its mute switch.
 */
function createMutableStdout(): MutableOutput {
  let muted = false;
  const stream = new Writable({
    write(chunk: Buffer, _encoding, callback): void {
      if (!muted) {
        process.stdout.write(chunk);
      }
      callback();
    },
  });
  return {
    stream,
    mute: (): void => {
      muted = true;
    },
  };
}

/**
 * Asks a question on the terminal without echoing the answer (for PINs).
 *
 * @param question - Prompt text.
 * @returns The trimmed answer.
 */
export async function askHidden(question: string): Promise<string> {
  const output = createMutableStdout();
  const readline = createInterface({ input: process.stdin, output: output.stream, terminal: true });
  try {
    const pendingAnswer = readline.question(question);
    // The prompt has been written synchronously; mute so the typed PIN is not echoed.
    output.mute();
    const answer = await pendingAnswer;
    process.stdout.write('\n');
    return answer.trim();
  } finally {
    readline.close();
  }
}
