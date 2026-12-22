import { fakePcsc } from '#src/testing/sign-run.ts';
import { expect, describe, test as it } from 'vitest';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { timing } from '#src/testing/testing.constants.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { createSetupModule } from '#src/modules/setup/setup.module.ts';
import { createYubiKeyModule } from '#src/core/yubikey/yubikey.module.ts';
import { fakeConfig, fakeConfigModule } from '#src/testing/fake-config.ts';
import { fakeWord, fakeBytes, fakeTimestamp } from '#src/testing/faker.ts';

describe('createSetupModule', () => {
  it('checks the arguments without touching a card or the terminal', () => {
    const terminal = new FakeTerminal();
    const { factory, contexts } = fakePcsc();
    const { check } = createSetupModule({
      terminal,
      stdout: new FakeOutput(),
      stderr: terminal.screen,
      signals: new FakeSignals(),
      random: fakeBytes,
      now: fakeTimestamp,
      yubiKey: createYubiKeyModule({ createPcscContext: factory, timing }),
      config: fakeConfigModule(fakeConfig()),
    });
    expect(() => check([])).not.toThrow();
    expect(() => check([fakeWord()])).toThrow(SETUP_MESSAGES.usage);
    expect(terminal.rawModes).toStrictEqual([]);
    expect(contexts).toStrictEqual([]);
  });
});
