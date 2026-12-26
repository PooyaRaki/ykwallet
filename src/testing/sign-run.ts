import { runSafe } from '#src/testing/safe-run.ts';
import { isHex, type Hex, recoverAddress } from 'viem';
import type { Run } from '#src/testing/testing.types.ts';
import type { FakeReader } from '#src/testing/fake-reader.ts';
import type { FakeContext } from '#src/testing/fake-context.ts';
import type { RunFakes } from '#src/testing/run-fakes.types.ts';
import { signatureLine } from '#src/testing/testing.constants.ts';

/**
 * Runs `ykwallet safe sign` with fakes, through its route and the real PIN guard; the terminal's screen is stderr.
 *
 * @param {readonly string[]} args - The command-line arguments.
 * @param {FakeReader[][]} readerSets - Readers per PC/SC context, as for `fakePcsc`.
 * @param {readonly string[]} [typed] - Keystrokes for each prompt, in order, the two PINs included.
 * @param {RunFakes} [fakes] - Signals, terminal, configuration and network to use instead of fresh ones.
 *
 * @returns {Promise<Run>} The exit code, both outputs, and the fakes for further checks.
 */
export async function runSign(
  args: readonly string[],
  readerSets: FakeReader[][],
  typed: readonly string[] = [],
  fakes: RunFakes = {},
): Promise<Run> {
  return await runSafe(['sign', ...args], readerSets, [...typed, ...(fakes.push ?? ['\r'])], fakes);
}

/**
 * Checks that every connection ended with a reset and every context was released exactly once.
 *
 * @param {readonly FakeReader[]} readers - Every reader used in the run.
 * @param {readonly FakeContext[]} contexts - Every PC/SC context created in the run.
 *
 * @returns {boolean} `true` when nothing was left connected or open.
 */
export function areAllResetAndReleased(readers: readonly FakeReader[], contexts: readonly FakeContext[]): boolean {
  return (
    readers.every((reader) => reader.disconnectCount === reader.connectCount) &&
    contexts.every((context) => context.closeCount === 1)
  );
}

/**
 * Recovers the signer of the signature printed on stdout.
 *
 * @param {string} stdout - What the command printed on stdout.
 * @param {Hex} hash - The safeTxHash that was signed.
 *
 * @returns {Promise<Hex | undefined>} The recovered address, or undefined if stdout is not exactly one signature line.
 */
export async function signerOf(stdout: string, hash: Hex): Promise<Hex | undefined> {
  const signature = stdout.trim();
  return signatureLine.test(stdout) && isHex(signature) ? await recoverAddress({ hash, signature }) : undefined;
}
