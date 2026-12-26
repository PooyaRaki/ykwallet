import { fakePcsc } from '#src/testing/fake-pcsc.ts';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { timing } from '#src/testing/testing.constants.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import type { GuardModule } from '#src/core/guard/guard.types.ts';
import { createGuardModule } from '#src/core/guard/guard.module.ts';
import { fakeConfig, boundConfig } from '#src/testing/fake-config.ts';
import { createYubiKeyModule } from '#src/core/yubikey/yubikey.module.ts';

/**
 * The real PIN guards over a computer without any card, for a test that builds a route but never runs it.
 *
 * @returns {GuardModule} The guards.
 */
export function idleGuards(): GuardModule {
  const yubiKey = createYubiKeyModule({ createPcscContext: fakePcsc().factory, timing });
  return createGuardModule({
    terminal: new FakeTerminal(),
    stdout: new FakeOutput(),
    stderr: new FakeOutput(),
    signals: new FakeSignals(),
    yubiKey,
    config: boundConfig(fakeConfig()),
  });
}
