import { vi } from 'vitest';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { RawTerminal } from '#src/core/terminal/raw-terminal.ts';
import type { TerminalIo } from '#src/core/terminal/terminal.types.ts';

/** What a scripted prompt run produced. */
export interface PromptRun<T> {
  /** The prompt's result, or why it failed. */
  readonly settled: PromiseSettledResult<T>;
  /** Everything the prompts wrote to stderr. */
  readonly screen: string;
  /** The byte chunks written to stderr, by reference, as the step left them. */
  readonly screenBytes: readonly Uint8Array[];
}

/**
 * Runs an interactive step against a fake user who types one answer per prompt.
 *
 * @param {readonly (string | Buffer)[]} answers - The keystrokes for each prompt, in order (end each with `\r`).
 * @param {(io: TerminalIo) => Promise<T>} run - The step under test.
 *
 * @returns {Promise<PromptRun<T>>} The settled result, the screen text and the byte chunks written to it.
 */
export async function runPrompt<T>(
  answers: readonly (string | Buffer)[],
  run: (io: TerminalIo) => Promise<T>,
): Promise<PromptRun<T>> {
  const terminal = new FakeTerminal();
  for (const answer of answers) {
    terminal.willType(answer);
  }
  const raw = RawTerminal.open(terminal, { onInterrupt: terminal.pause.bind(terminal), drainMs: 0 });
  const [settled] = await Promise.allSettled([run({ terminal: raw, stderr: terminal.screen })]);
  raw.close();
  return { settled, screen: terminal.screen.text, screenBytes: terminal.screen.byteChunks };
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
  const spy = vi.spyOn(Buffer, 'alloc').mockImplementation((...args: Parameters<typeof Buffer.alloc>) => {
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

/**
 * Checks that at least one buffer was allocated and that every one of them is now all zeroes.
 *
 * @param {readonly Buffer[]} buffers - The buffers recorded by {@link withAllocations}.
 *
 * @returns {boolean} `false` for an empty list (the test observed nothing) or if any byte is non-zero.
 */
export function allZeroed(buffers: readonly Buffer[]): boolean {
  return buffers.length > 0 && buffers.every((buffer) => buffer.every((byte) => byte === 0));
}
