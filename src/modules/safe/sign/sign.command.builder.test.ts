import { faker } from '@faker-js/faker';
import { FakeHttp } from '#src/testing/fake-http.ts';
import { fakeCard } from '#src/testing/fake-card.ts';
import { expect, describe, test as it } from 'vitest';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { request } from '#src/testing/safe-tx-fixture.ts';
import { visiblePrompt } from '#src/testing/screen-text.ts';
import { runSign, signerOf } from '#src/testing/sign-run.ts';
import { transactionAnswers } from '#src/testing/service-answers.ts';
import type { Run, SafeTxFixture } from '#src/testing/testing.types.ts';
import { SAFE_API_MESSAGES } from '#src/modules/safe/api/api.messages.ts';
import { TERMINAL_MESSAGES } from '#src/core/terminal/terminal.messages.ts';
import { SUPPORTED_SAFE_VERSIONS } from '#src/modules/safe/tx/tx.constants.ts';
import { BUILD_METHOD } from '#src/modules/safe/sign/builder/builder.constants.ts';
import { VALIDATION_MESSAGES } from '#src/shared/validation/validation.messages.ts';
import { BUILDER_MESSAGES } from '#src/modules/safe/sign/builder/builder.messages.ts';
import { fakePin, fakeChainId, fakeReaderName, fakeServiceUrl, fakeSafeTxFixture } from '#src/testing/faker.ts';

const DOWN = '\u001b[B';
const fixture: SafeTxFixture = fakeSafeTxFixture();
const pin = fakePin();

/**
 * Runs `ykwallet safe sign` without a transaction, answering how to give it, then signing.
 *
 * @param {readonly string[]} building - The keys typed from the choice until the transaction is given.
 * @param {{ http?: FakeHttp; config?: unknown }} [services] - The network and the configuration file.
 *
 * @returns {Promise<{ run: Run; address: string }>} The run, and the signer's address.
 */
async function signBuilt(
  building: readonly string[],
  services: { http?: FakeHttp; config?: unknown } = {},
): Promise<{ run: Run; address: string }> {
  const card = fakeCard();
  const run = await runSign(
    ['--signer', card.address],
    [[new FakeReader(fakeReaderName(), { card })]],
    [...building, 'sign\r', `${pin}\r`],
    { http: services.http ?? new FakeHttp([]), config: { config: services.config, serial: card.serial } },
  );
  return { run, address: card.address };
}

describe('runSignCommand without a transaction', () => {
  it('fetches it by the safeTxHash and chain typed, in online mode', async () => {
    const chainId = fakeChainId();
    const { hash } = request(fixture, { chainId });
    const config = { mode: 'online', txServices: { [chainId]: fakeServiceUrl() } };
    const http = new FakeHttp(transactionAnswers(fixture));
    const { run, address } = await signBuilt([`${BUILD_METHOD.FETCH}\r`, `${hash}\r`, `${chainId}\r`], {
      http,
      config,
    });
    expect(run.exitCode).toBe(0);
    expect(run.stderr).toContain(BUILDER_MESSAGES.methodTitle);
    expect(await signerOf(run.stdout, hash)).toBe(address);
  });
});

describe('runSignCommand building the transaction', () => {
  it('builds it field by field, taking the defaults on Enter, and asks again after a refused value', async () => {
    const chainId = fakeChainId();
    const safeVersion = faker.helpers.arrayElement(SUPPORTED_SAFE_VERSIONS);
    const { hash } = request(fixture, { chainId, safeVersion });
    const typed = [
      `${BUILD_METHOD.FIELDS}\r`,
      '0x1234\r',
      `${fixture.safeAddress}\r`,
      `${chainId}\r`,
      `${safeVersion}\r`,
      `${fixture.tokenAddress}\r`,
      '\r',
      `${fixture.transferData}\r`,
      '\r',
      `${fixture.nonce}\r`,
      ...Array.from({ length: 5 }, () => '\r'),
    ];
    const { run, address } = await signBuilt(typed);
    expect(run.exitCode).toBe(0);
    expect(run.stderr).toContain(TERMINAL_MESSAGES.refusedValue('safeAddress', VALIDATION_MESSAGES.invalidAddress));
    expect(await signerOf(run.stdout, hash)).toBe(address);
  });

  it('builds it in a form, moving between the fields with the arrow keys', async () => {
    const chainId = fakeChainId();
    const safeVersion = faker.helpers.arrayElement(SUPPORTED_SAFE_VERSIONS);
    const { hash } = request(fixture, { chainId, safeVersion });
    /**
     * The keys that open a field, type a value into it and move to the next one.
     *
     * @param {string} value - The value to type.
     *
     * @returns {string[]} Enter, the value with Enter, and the down arrow.
     */
    function edit(value: string): string[] {
      return ['\r', `${value}\r`, DOWN];
    }
    const typed = [
      `${BUILD_METHOD.FORM}\r`,
      ...edit(fixture.safeAddress),
      ...edit(String(chainId)),
      ...edit(safeVersion),
      ...edit(fixture.tokenAddress),
      DOWN,
      ...edit(fixture.transferData),
      DOWN,
      ...edit(fixture.nonce),
      ...Array.from({ length: 5 }, () => DOWN),
      '\r',
    ];
    const { run, address } = await signBuilt(typed);
    expect(run.exitCode).toBe(0);
    expect(run.stderr).toContain(BUILDER_MESSAGES.formTitle);
    expect(await signerOf(run.stdout, hash)).toBe(address);
  });
});

describe('runSignCommand without a choice', () => {
  it('refuses the fetch in offline mode before asking for the hash', async () => {
    const { run } = await signBuilt([`${BUILD_METHOD.FETCH}\r`]);
    expect(run.exitCode).toBe(1);
    expect(run.stderr).toContain(SAFE_API_MESSAGES.offline);
    expect(run.stderr).not.toContain(visiblePrompt('safeTxHash ('));
  });

  it('refuses to go on without a choice', async () => {
    const { run } = await signBuilt(['\r']);
    expect(run.exitCode).toBe(1);
    expect(run.stderr).toContain(BUILDER_MESSAGES.noMethod);
  });
});
