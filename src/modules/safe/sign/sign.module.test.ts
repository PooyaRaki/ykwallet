import { fakePcsc } from '#src/testing/sign-run.ts';
import { FakeHttp } from '#src/testing/fake-http.ts';
import { expect, describe, test as it } from 'vitest';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { timing } from '#src/testing/testing.constants.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { fakeHash, fakeChainId } from '#src/testing/faker.ts';
import { SIGN_MESSAGES } from '#src/modules/safe/sign/sign.messages.ts';
import { createSignModule } from '#src/modules/safe/sign/sign.module.ts';
import { createYubiKeyModule } from '#src/core/yubikey/yubikey.module.ts';
import { fakeConfig, fakeConfigModule } from '#src/testing/fake-config.ts';

describe('createSignModule', () => {
  it('checks the arguments without touching a card, the terminal or the network', () => {
    const terminal = new FakeTerminal();
    const http = new FakeHttp([]);
    const { factory, contexts } = fakePcsc();
    const { check } = createSignModule({
      terminal,
      stdout: new FakeOutput(),
      stderr: terminal.screen,
      signals: new FakeSignals(),
      yubiKey: createYubiKeyModule({ createPcscContext: factory, timing }),
      config: fakeConfigModule(fakeConfig()),
      http: http.fetch,
    });
    expect(() => check([fakeHash(), '--chain-id', String(fakeChainId())])).not.toThrow();
    expect(() => check([fakeHash()])).toThrow(SIGN_MESSAGES.noChainId(SIGN_MESSAGES.usage));
    expect(terminal.rawModes).toStrictEqual([]);
    expect(contexts).toStrictEqual([]);
    expect(http.requests).toStrictEqual([]);
  });
});
