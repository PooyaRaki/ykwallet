// Runs the sign command end to end with fakes. Only imported by tests.
import { type Hex, recoverAddress } from 'viem';
import { FakeOutput } from './fake-output.ts';
import { FakeContext } from './fake-context.ts';
import { FakeSignals } from './fake-signals.ts';
import { FakeTerminal } from './fake-terminal.ts';
import type { FakeReader } from './fake-reader.ts';
import { runSignCommand } from '../cli/sign-command.ts';
import type { PcscFactory } from '../types/yubikey.types.ts';

/** A single signature line on stdout. */
const signatureLine = /^0x[0-9a-f]{130}\n$/u;

/** Short reader timings for tests. */
const timing = { timeoutMs: 60, settleMs: 5 } as const;

/** Result of one CLI run. */
export interface Run {
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
  readonly terminal: FakeTerminal;
  readonly contexts: FakeContext[];
  readonly signals: FakeSignals;
}

/** Fakes a test wants to control itself. */
export interface RunFakes {
  readonly signals?: FakeSignals;
  readonly terminal?: FakeTerminal;
}

/**
 * Builds a PC/SC factory; each call creates a context announcing the next set of readers (the last set repeats).
 *
 * @param readerSets - Readers per context: the first for discovery, the second for the signing session.
 * @returns The factory and the contexts it created.
 */
export function fakePcsc(...readerSets: FakeReader[][]): { factory: PcscFactory; contexts: FakeContext[] } {
  const contexts: FakeContext[] = [];
  const factory: PcscFactory = () => {
    const context = new FakeContext();
    const readers = readerSets[Math.min(contexts.length, readerSets.length - 1)] ?? [];
    contexts.push(context);
    queueMicrotask(() => {
      for (const reader of readers) {
        context.attach(reader);
      }
    });
    return context;
  };
  return { factory, contexts };
}

/**
 * Runs the sign command with fakes; the terminal's screen is stderr.
 *
 * @param args - Command-line arguments.
 * @param readerSets - Readers per PC/SC context.
 * @param typed - Keystrokes for each prompt, in order.
 * @param fakes - Signals and terminal to use instead of fresh ones.
 * @returns What happened.
 */
export async function runSign(
  args: readonly string[],
  readerSets: FakeReader[][],
  typed: readonly string[] = [],
  fakes: RunFakes = {},
): Promise<Run> {
  const { signals = new FakeSignals(), terminal = new FakeTerminal() } = fakes;
  for (const keys of typed) {
    terminal.willType(keys);
  }
  const stdout = new FakeOutput();
  const { factory, contexts } = fakePcsc(...readerSets);
  const exitCode = await runSignCommand({
    args,
    terminal,
    stdout,
    stderr: terminal.screen,
    signals,
    createPcscContext: factory,
    timing,
  });
  return { exitCode, stdout: stdout.text, stderr: terminal.screen.text, terminal, contexts, signals };
}

/**
 * Checks that every connection ended with a reset and every context was released exactly once.
 *
 * @param readers - Readers used.
 * @param contexts - Contexts created.
 * @returns True if so.
 */
export function allResetAndReleased(readers: readonly FakeReader[], contexts: readonly FakeContext[]): boolean {
  return (
    readers.every((reader) => reader.dispositions.length === reader.shareModes.length) &&
    readers.every((reader) => reader.dispositions.every((disposition) => disposition === reader.SCARD_RESET_CARD)) &&
    contexts.every((context) => context.closeCount === 1)
  );
}

/**
 * Recovers the signer of the signature printed on stdout.
 *
 * @param stdout - Captured stdout.
 * @param hash - The hash that was signed.
 * @returns The recovered address, or undefined if stdout is not exactly one signature line.
 */
export async function signerOf(stdout: string, hash: Hex): Promise<Hex | undefined> {
  return signatureLine.test(stdout) ? await recoverAddress({ hash, signature: stdout.trim() as Hex }) : undefined;
}
