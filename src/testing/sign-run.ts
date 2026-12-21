import { randomBytes } from 'node:crypto';
import { FakeHttp } from '#src/testing/fake-http.ts';
import { isHex, type Hex, recoverAddress } from 'viem';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { FakeContext } from '#src/testing/fake-context.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import type { FakeReader } from '#src/testing/fake-reader.ts';
import type { PcscFactory } from '#src/core/pcsc/pcsc.types.ts';
import type { Run, RunFakes } from '#src/testing/testing.types.ts';
import { createConfigModule } from '#src/core/config/config.module.ts';
import { createSignModule } from '#src/modules/safe/sign/sign.module.ts';
import { createYubiKeyModule } from '#src/core/yubikey/yubikey.module.ts';
import { timing, signatureLine } from '#src/testing/testing.constants.ts';
import { fakeConfig, fakeConfigModule } from '#src/testing/fake-config.ts';

/**
 * Builds a PC/SC factory; each call creates a context announcing the next set of readers (the last set repeats).
 *
 * @param {...FakeReader[]} readerSets - Readers per context: the first for discovery, the second for the signing
 * session.
 *
 * @returns {{ factory: PcscFactory; contexts: FakeContext[] }} The factory, and every context it created so far.
 */
export function fakePcsc(...readerSets: FakeReader[][]): { factory: PcscFactory; contexts: FakeContext[] } {
  const contexts: FakeContext[] = [];
  /**
   * Creates the next context and announces its readers on the next microtask.
   *
   * @returns {FakeContext} The new context.
   */
  const factory: PcscFactory = (): FakeContext => {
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
 * @param {readonly string[]} args - The command-line arguments.
 * @param {FakeReader[][]} readerSets - Readers per PC/SC context, as for {@link fakePcsc}.
 * @param {readonly string[]} [typed] - Keystrokes for each prompt, in order.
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
  const { signals = new FakeSignals(), terminal = new FakeTerminal(), http = new FakeHttp([]) } = fakes;
  for (const keys of [...typed, ...(fakes.push ?? ['\r'])]) {
    terminal.willType(keys);
  }
  const stdout = new FakeOutput();
  const { factory, contexts } = fakePcsc(...readerSets);
  const io = { terminal, stdout, stderr: terminal.screen, signals };
  const yubiKey = createYubiKeyModule({ createPcscContext: factory, timing });
  const config =
    fakes.configSources === undefined
      ? fakeConfigModule(fakeConfig(fakes.config).sources)
      : createConfigModule(fakes.configSources, yubiKey.configKeyStore(io), randomBytes);
  const exitCode = await createSignModule({ ...io, yubiKey, config, http: http.fetch }).run(args);
  return { exitCode, stdout: stdout.text, stderr: terminal.screen.text, terminal, contexts, signals };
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
