import { fakePcsc } from '#src/testing/sign-run.ts';
import { expect, describe, test as it } from 'vitest';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { timing } from '#src/testing/testing.constants.ts';
import { fakeWord, fakeBytes } from '#src/testing/faker.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { createYubiKeyModule } from '#src/core/yubikey/yubikey.module.ts';
import { ADDRESS_MESSAGES } from '#src/modules/address/address.messages.ts';
import { createAddressModule } from '#src/modules/address/address.module.ts';

describe('createAddressModule', () => {
  it('checks the arguments without touching a card or the terminal', () => {
    const terminal = new FakeTerminal();
    const { factory, contexts } = fakePcsc();
    const { check } = createAddressModule({
      terminal,
      stdout: new FakeOutput(),
      stderr: terminal.screen,
      signals: new FakeSignals(),
      random: fakeBytes,
      yubiKey: createYubiKeyModule({ createPcscContext: factory, timing }),
    });
    expect(() => check([])).not.toThrow();
    expect(() => check([fakeWord()])).toThrow(ADDRESS_MESSAGES.noArguments(ADDRESS_MESSAGES.usage));
    expect(terminal.rawModes).toStrictEqual([]);
    expect(contexts).toStrictEqual([]);
  });
});
