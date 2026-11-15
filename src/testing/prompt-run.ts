import { spyOn } from 'bun:test';
import { RawTerminal } from '#src/cli/raw-terminal.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import type { PromptIo } from '#src/types/cli.types.ts';

/** What a scripted prompt run produced. */
export interface PromptRun<T> {
  /** The prompt's result, or why it failed. */
  readonly settled: PromiseSettledResult<T>;
  /** Everything the prompts wrote to stderr. */
  readonly screen: string;
  /** The terminal, to check the keystrokes it emitted. */
  readonly terminal: FakeTerminal;
}

/**
 * Runs an interactive step against a fake user who types one answer per prompt.
 *
 * @param {readonly (string | Buffer)[]} answers - The keystrokes for each prompt, in order (end each with `\r`).
 * @param {(io: PromptIo, terminal: FakeTerminal) => Promise<T>} run - The step under test; the fake terminal lets it
 * type keystrokes of its own.
 *
 * @returns {Promise<PromptRun<T>>} The settled result, the screen text and the terminal.
 */
export async function runPrompt<T>(
  answers: readonly (string | Buffer)[],
  run: (io: PromptIo, terminal: FakeTerminal) => Promise<T>,
): Promise<PromptRun<T>> {
  const terminal = new FakeTerminal();
  for (const answer of answers) {
    terminal.willType(answer);
  }
  const interrupts: string[] = [];
  const raw = RawTerminal.open(terminal, { onInterrupt: () => interrupts.push('SIGINT'), drainMs: 0 });
  const [settled] = await Promise.allSettled([run({ terminal: raw, stderr: terminal.screen }, terminal)]);
  raw.close();
  return { settled, screen: terminal.screen.text, terminal };
}

/**
 * Returns the error a run failed with, failing the test if it succeeded.
 *
 * @param {PromptRun<unknown>} result - The finished run.
 *
 * @returns {unknown} The rejection reason.
 * @throws {TypeError} If the run succeeded.
 */
export function failureOf(result: PromptRun<unknown>): unknown {
  if (result.settled.status === 'rejected') {
    return result.settled.reason;
  }
  throw new TypeError('Expected the prompt to fail');
}

/**
 * Returns the value a run produced, failing the test if it failed.
 *
 * @param {PromptRun<T>} result - The finished run.
 *
 * @returns {T} The fulfilled value.
 * @throws {TypeError} If the run failed.
 */
export function successOf<T>(result: PromptRun<T>): T {
  if (result.settled.status === 'fulfilled') {
    return result.settled.value;
  }
  throw new TypeError('Expected the prompt to succeed');
}

/**
 * Records every buffer `Buffer.alloc` hands out while `run` executes, to check that secrets were zeroed.
 *
 * @param {() => Promise<T>} run - The code to observe.
 *
 * @returns {Promise<{ value: T; buffers: Buffer[] }>} What `run` returned (a failure is rethrown after restoring
 * `Buffer.alloc`) and the buffers allocated, in order.
 * @throws {unknown} Whatever `run` throws.
 */
export async function withAllocations<T>(run: () => Promise<T>): Promise<{ value: T; buffers: Buffer[] }> {
  const buffers: Buffer[] = [];
  const original = Buffer.alloc.bind(Buffer);
  const spy = spyOn(Buffer, 'alloc').mockImplementation((...args: Parameters<typeof Buffer.alloc>) => {
    const buffer = original(...args);
    buffers.push(buffer);
    return buffer;
  });
  try {
    return { value: await run(), buffers };
  } finally {
    spy.mockRestore();
  }
}
