import { fakeBytes } from '#src/testing/faker.ts';
import { fakePcsc } from '#src/testing/sign-run.ts';
import type { Run } from '#src/testing/testing.types.ts';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { timing } from '#src/testing/testing.constants.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import type { FakeReader } from '#src/testing/fake-reader.ts';
import type { RandomRunFakes } from '#src/testing/run-fakes.types.ts';
import { recordingSessions } from '#src/testing/recording-sessions.ts';
import { createYubiKeyModule } from '#src/core/yubikey/yubikey.module.ts';
import { createAddressModule } from '#src/modules/address/address.module.ts';

/**
 * Runs the address command with fakes; the terminal's screen is stderr.
 *
 * @param {readonly string[]} args - The command-line arguments after `address`.
 * @param {FakeReader[][]} readerSets - Readers per PC/SC context: the first for discovery, the second for the session.
 * @param {readonly string[]} [typed] - Keystrokes for each prompt, in order.
 * @param {RandomRunFakes} [fakes] - Signals, terminal and random source to use instead of fresh ones (faker bytes).
 *
 * @returns {Promise<Run>} The exit code, both outputs, and the fakes for further checks.
 */
export async function runAddress(
  args: readonly string[],
  readerSets: FakeReader[][],
  typed: readonly string[] = [],
  fakes: RandomRunFakes = {},
): Promise<Run> {
  const { signals = new FakeSignals(), terminal = new FakeTerminal(), random = fakeBytes } = fakes;
  for (const keys of typed) {
    terminal.willType(keys);
  }
  const stdout = new FakeOutput();
  const { factory, contexts } = fakePcsc(...readerSets);
  const { yubiKey, allowlists } = recordingSessions(createYubiKeyModule({ createPcscContext: factory, timing }));
  const exitCode = await createAddressModule({
    terminal,
    stdout,
    stderr: terminal.screen,
    signals,
    random,
    yubiKey,
  }).run(args);
  return { exitCode, stdout: stdout.text, stderr: terminal.screen.text, terminal, contexts, signals, allowlists };
}
