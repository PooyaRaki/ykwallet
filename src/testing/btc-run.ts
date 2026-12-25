import { fakeBytes } from '#src/testing/faker.ts';
import { fakePcsc } from '#src/testing/sign-run.ts';
import { FakeHttp } from '#src/testing/fake-http.ts';
import type { Run } from '#src/testing/testing.types.ts';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { timing } from '#src/testing/testing.constants.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import type { FakeReader } from '#src/testing/fake-reader.ts';
import { runConfigModule } from '#src/testing/fake-config.ts';
import type { BtcModule } from '#src/modules/btc/btc.types.ts';
import { createBtcModule } from '#src/modules/btc/btc.module.ts';
import type { RandomRunFakes } from '#src/testing/run-fakes.types.ts';
import { recordingSessions } from '#src/testing/recording-sessions.ts';
import { createYubiKeyModule } from '#src/core/yubikey/yubikey.module.ts';

/**
 * Runs one `ykwallet btc` command with fakes; the terminal's screen is stderr.
 *
 * @param {readonly [keyof BtcModule, ...string[]]} words - The words after `btc`: the command, then its arguments.
 * @param {FakeReader[][]} readerSets - Readers per PC/SC context: the first for discovery, the second for the session.
 * @param {readonly string[]} [typed] - Keystrokes for each prompt, in order.
 * @param {RandomRunFakes} [fakes] - Signals, terminal, configuration, network and random source to use instead of
 * fresh ones (no configuration file, a network that answers nothing, faker bytes).
 *
 * @returns {Promise<Run>} The exit code, both outputs, and the fakes for further checks.
 */
export async function runBtc(
  words: readonly [keyof BtcModule, ...string[]],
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
  const io = { terminal, stdout, stderr: terminal.screen, signals };
  const { yubiKey, allowlists } = recordingSessions(createYubiKeyModule({ createPcscContext: factory, timing }));
  const [command, ...args] = words;
  const exitCode = await createBtcModule({
    ...io,
    random,
    config: runConfigModule(fakes, yubiKey.configKeyStore(io)),
    http: (fakes.http ?? new FakeHttp([])).fetch,
    yubiKey,
  })[command].run(args);
  return { exitCode, stdout: stdout.text, stderr: terminal.screen.text, terminal, contexts, signals, allowlists };
}
