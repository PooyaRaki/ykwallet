import { FakeHttp } from '#src/testing/fake-http.ts';
import { expect, describe, test as it } from 'vitest';
import { errorLine } from '#src/testing/screen-text.ts';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import type { SafeModule } from '#src/modules/safe/safe.types.ts';
import { createSafeRoute } from '#src/modules/safe/safe.route.ts';
import { SAFE_MESSAGES } from '#src/modules/safe/safe.messages.ts';
import { createSafeModule } from '#src/modules/safe/safe.module.ts';
import type { FakeConfig } from '#src/testing/fake-services.types.ts';
import { PUSH_MESSAGES } from '#src/modules/safe/push/push.messages.ts';
import { SIGN_MESSAGES } from '#src/modules/safe/sign/sign.messages.ts';
import { SAFE_API_MESSAGES } from '#src/modules/safe/api/api.messages.ts';
import { createYubiKeyModule } from '#src/core/yubikey/yubikey.module.ts';
import { FETCH_MESSAGES } from '#src/modules/safe/fetch/fetch.messages.ts';
import { fakeConfig, fakeConfigModule } from '#src/testing/fake-config.ts';
import { DEFAULT_READER_TIMING } from '#src/core/yubikey/yubikey.constants.ts';
import { fakeHash, fakeChainId, fakeOwnerSignature } from '#src/testing/faker.ts';

/**
 * Builds the Safe module over no card to sign with, no terminal and a network that answers nothing.
 *
 * @param {FakeConfig} files - The configuration.
 *
 * @returns {{ safe: SafeModule; stderr: FakeOutput }} The module, and its stderr.
 */
function safeModule(files: FakeConfig): { safe: SafeModule; stderr: FakeOutput } {
  const stderr = new FakeOutput();
  const yubiKey = createYubiKeyModule({
    createPcscContext: (): never => {
      throw new Error('no card in this test');
    },
    timing: DEFAULT_READER_TIMING,
  });
  const safe = createSafeModule({
    terminal: new FakeTerminal(false),
    stdout: new FakeOutput(),
    stderr,
    signals: new FakeSignals(),
    yubiKey,
    config: fakeConfigModule(files),
    http: new FakeHttp([]).fetch,
  });
  return { safe, stderr };
}

describe('createSafeRoute', () => {
  it('creates the safe group with fetch, sign and push, in that order', () => {
    const route = createSafeRoute(safeModule(fakeConfig()).safe);
    expect(route.kind).toBe('group');
    expect(route.names).toStrictEqual(['safe']);
    expect(route.summary).toBe(SAFE_MESSAGES.summary);
    expect(route.children.map((child) => [child.names, child.summary])).toStrictEqual([
      [['fetch'], FETCH_MESSAGES.summary],
      [['sign'], SIGN_MESSAGES.summary],
      [['push'], PUSH_MESSAGES.summary],
    ]);
  });

  it('checks the arguments of fetch and push without running them', () => {
    const { safe, stderr } = safeModule(fakeConfig());
    expect(() => safe.fetch.check([fakeHash(), '--chain-id', String(fakeChainId())])).not.toThrow();
    expect(() => safe.fetch.check([fakeHash()])).toThrow(FETCH_MESSAGES.noChainId(FETCH_MESSAGES.usage));
    expect(() => safe.push.check([fakeHash(), fakeOwnerSignature()])).not.toThrow();
    expect(() => safe.push.check([fakeHash()])).toThrow(PUSH_MESSAGES.twoArguments(PUSH_MESSAGES.usage));
    expect(stderr.text).toBe('');
  });

  it('runs fetch and push through their modules, which ask for their services', async () => {
    const chainId = fakeChainId();
    const { safe, stderr } = safeModule(fakeConfig());
    expect(await safe.fetch.run([fakeHash(), '--chain-id', String(chainId)])).toBe(1);
    expect(await safe.push.run([fakeHash(), fakeOwnerSignature()])).toBe(1);
    const lines = [SAFE_API_MESSAGES.noTxService(chainId), SAFE_API_MESSAGES.noQueueService];
    expect(stderr.text).toBe(lines.map(errorLine).join(''));
  });
});
