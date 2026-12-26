import { FakeHttp } from '#src/testing/fake-http.ts';
import { expect, describe, test as it } from 'vitest';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { transactionJson } from '#src/testing/safe-tx-fixture.ts';
import { fakeConfig, boundConfig } from '#src/testing/fake-config.ts';
import type { SignModule } from '#src/modules/safe/sign/sign.types.ts';
import { SIGN_MESSAGES } from '#src/modules/safe/sign/sign.messages.ts';
import { createSignModule } from '#src/modules/safe/sign/sign.module.ts';
import { fakeHash, fakeAddress, fakeChainId, fakeSafeTxFixture } from '#src/testing/faker.ts';

/**
 * Builds the sign module over fakes that answer nothing.
 *
 * @returns {{ module: SignModule; http: FakeHttp }} The module and the network.
 */
function signModule(): { module: SignModule; http: FakeHttp } {
  const http = new FakeHttp([]);
  const config = boundConfig(fakeConfig());
  return { module: createSignModule({ stdout: new FakeOutput(), config, http: http.fetch }), http };
}

describe('createSignModule', () => {
  it('checks the arguments without touching the network', () => {
    const { module, http } = signModule();
    expect(() => module.check([fakeHash(), '--chain-id', String(fakeChainId())])).not.toThrow();
    expect(() => module.check([fakeHash()])).toThrow(SIGN_MESSAGES.noChainId(SIGN_MESSAGES.usage));
    expect(http.requests).toStrictEqual([]);
  });

  it('tells the guard which key the arguments ask for, and whether they accept old firmware', () => {
    const { module } = signModule();
    const json = JSON.stringify(transactionJson(fakeSafeTxFixture()));
    const signer = fakeAddress();
    expect(module.choose([json])).toStrictEqual({ signer: undefined, oldFirmware: 'overridable' });
    expect(module.choose([json, '--signer', signer, '--i-accept-old-firmware'])).toStrictEqual({
      signer,
      oldFirmware: 'accept',
    });
  });
});
