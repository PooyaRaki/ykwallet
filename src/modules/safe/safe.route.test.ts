import { FakeHttp } from '#src/testing/fake-http.ts';
import { expect, describe, test as it } from 'vitest';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { fakeConfig } from '#src/testing/fake-config.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { createSafeRoute } from '#src/modules/safe/safe.route.ts';
import { SAFE_MESSAGES } from '#src/modules/safe/safe.messages.ts';
import { createSafeModule } from '#src/modules/safe/safe.module.ts';
import { createConfigModule } from '#src/core/config/config.module.ts';
import { PUSH_MESSAGES } from '#src/modules/safe/push/push.messages.ts';
import { SIGN_MESSAGES } from '#src/modules/safe/sign/sign.messages.ts';
import { createYubiKeyModule } from '#src/core/yubikey/yubikey.module.ts';
import { FETCH_MESSAGES } from '#src/modules/safe/fetch/fetch.messages.ts';
import { DEFAULT_READER_TIMING } from '#src/core/yubikey/yubikey.constants.ts';

describe('createSafeRoute', () => {
  it('creates the safe group with fetch, sign and push, in that order', () => {
    const yubiKey = createYubiKeyModule({
      createPcscContext: (): never => {
        throw new Error('no card in this test');
      },
      timing: DEFAULT_READER_TIMING,
    });
    const safe = createSafeModule({
      terminal: new FakeTerminal(),
      stdout: new FakeOutput(),
      stderr: new FakeOutput(),
      signals: new FakeSignals(),
      yubiKey,
      config: createConfigModule(fakeConfig().sources),
      http: new FakeHttp([]).fetch,
    });
    const route = createSafeRoute(safe);
    expect(route.kind).toBe('group');
    expect(route.names).toStrictEqual(['safe']);
    expect(route.summary).toBe(SAFE_MESSAGES.summary);
    expect(route.children.map((child) => [child.names, child.summary])).toStrictEqual([
      [['fetch'], FETCH_MESSAGES.summary],
      [['sign'], SIGN_MESSAGES.summary],
      [['push'], PUSH_MESSAGES.summary],
    ]);
  });
});
