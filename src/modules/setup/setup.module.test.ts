import { fakePcsc } from '#src/testing/fake-pcsc.ts';
import { expect, describe, test as it } from 'vitest';
import { errorLine } from '#src/testing/screen-text.ts';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { timing } from '#src/testing/testing.constants.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { fakeConfig, boundConfig } from '#src/testing/fake-config.ts';
import { createSetupModule } from '#src/modules/setup/setup.module.ts';
import { createYubiKeyModule } from '#src/core/yubikey/yubikey.module.ts';
import { fakeWord, fakeBytes, fakeTimestamp } from '#src/testing/faker.ts';

describe('createSetupModule', () => {
  it('refuses an argument without touching a card or the terminal', async () => {
    const terminal = new FakeTerminal();
    const { factory, contexts } = fakePcsc();
    const { run } = createSetupModule({
      terminal,
      stdout: new FakeOutput(),
      stderr: terminal.screen,
      signals: new FakeSignals(),
      random: fakeBytes,
      now: fakeTimestamp,
      yubiKey: createYubiKeyModule({ createPcscContext: factory, timing }),
      config: boundConfig(fakeConfig()),
    });
    expect(await run([fakeWord()])).toBe(1);
    expect(terminal.screen.text).toBe(errorLine(SETUP_MESSAGES.usage));
    expect(terminal.rawModes).toStrictEqual([]);
    expect(contexts).toStrictEqual([]);
  });
});
