import { faker } from '@faker-js/faker';
import { FakeHttp } from '#src/testing/fake-http.ts';
import { fakeCard } from '#src/testing/fake-card.ts';
import { expect, describe, test as it } from 'vitest';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { visiblePrompt } from '#src/testing/screen-text.ts';
import { runSign, signerOf } from '#src/testing/sign-run.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { SIGN_MESSAGES } from '#src/modules/safe/sign/sign.messages.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import { SAFE_API_MESSAGES } from '#src/modules/safe/api/api.messages.ts';
import { request, transactionJson } from '#src/testing/safe-tx-fixture.ts';
import type { FakeConfigOptions } from '#src/testing/fake-services.types.ts';
import type { Run, FakeCard, SafeTxFixture } from '#src/testing/testing.types.ts';
import { signedAnswer, signatureAdded, transactionAnswers } from '#src/testing/service-answers.ts';
import {
  fakePin,
  fakeHash,
  fakeChainId,
  fakeReaderName,
  fakeServiceUrl,
  fakeSafeTxFixture,
  fakeOwnerSignature,
} from '#src/testing/faker.ts';

const fixture: SafeTxFixture = fakeSafeTxFixture();
const txJson = JSON.stringify(transactionJson(fixture));
const { hash } = request(fixture);
const pin = fakePin();
const pushPrompt = visiblePrompt(`${SIGN_MESSAGES.pushQuestion} (y/N): `);

/**
 * Signs the fixture's transaction, given as JSON, then answers the push question.
 *
 * @param {FakeCard} card - The card that signs.
 * @param {readonly string[]} push - The keys typed at the push question and any prompt it leads to.
 * @param {{ http: FakeHttp; config?: FakeConfigOptions }} services - The network and the configuration.
 *
 * @returns {Promise<Run>} The run.
 */
async function signThenPush(
  card: FakeCard,
  push: readonly string[],
  services: { http: FakeHttp; config?: FakeConfigOptions },
): Promise<Run> {
  return await runSign(
    [txJson, '--signer', card.address],
    [[new FakeReader(fakeReaderName(), { card })]],
    [`${pin}\r`, 'sign\r', `${pin}\r`],
    { ...services, config: { ...services.config, serial: card.serial }, push },
  );
}

describe('runSignCommand, by safeTxHash', () => {
  it('fetches the transaction and its signatures from the Queue Service, and only the Safe from the Transaction Service', async () => {
    const chainId = fakeChainId();
    const [queueService, txService] = [fakeServiceUrl(), fakeServiceUrl()];
    const { hash: safeTxHash } = request(fixture, { chainId });
    const card = fakeCard();
    const http = new FakeHttp([...transactionAnswers(fixture, chainId), signedAnswer(fixture, chainId, [])]);
    const { exitCode, stdout, contexts } = await runSign(
      [safeTxHash, '--signer', card.address],
      [[new FakeReader(fakeReaderName(), { card })]],
      [`${pin}\r`, 'sign\r', `${pin}\r`],
      { http, config: { config: { queueService, txServices: { [chainId]: txService } }, serial: card.serial } },
    );
    expect(exitCode).toBe(0);
    expect(await signerOf(stdout, safeTxHash)).toBe(card.address);
    expect(http.requests.map(({ url }) => url)).toStrictEqual([
      `${queueService}/api/v1/multisig-transactions/${safeTxHash}`,
      `${txService}/api/v1/safes/${fixture.safeAddress}/`,
      `${queueService}/api/v1/multisig-transactions/${safeTxHash}`,
    ]);
    expect(contexts).toHaveLength(3);
  });

  it('refuses a transaction that does not hash to the hash asked for, before the review', async () => {
    const [chainId, asked] = [fakeChainId(), fakeHash()];
    const { hash: computed } = request(fixture, { chainId });
    const card = fakeCard();
    const readers = [new FakeReader(fakeReaderName(), { card })];
    const config = { config: { queueService: fakeServiceUrl(), txServices: { [chainId]: fakeServiceUrl() } } };
    const { exitCode, stdout, stderr } = await runSign([asked], [readers], ['y\r', `${pin}\r`], {
      http: new FakeHttp(transactionAnswers(fixture, chainId)),
      config,
    });
    expect({ exitCode, stdout }).toStrictEqual({ exitCode: 1, stdout: '' });
    expect(stderr).toContain(SAFE_API_MESSAGES.hashMismatch(asked, computed));
    expect(card.verifiedPins).toHaveLength(1);
  });
});

describe('runSignCommand, push offer', () => {
  it('adds the printed signature to the Queue Service on yes, and names the owner it is from', async () => {
    const card = fakeCard();
    const queueService = fakeServiceUrl();
    const http = new FakeHttp([signedAnswer(fixture, 1, []), signatureAdded(card.address, hash, fakeOwnerSignature())]);
    const config = { config: { queueService } };
    const { exitCode, stdout, stderr } = await signThenPush(card, ['y\r'], { http, config });
    expect(exitCode).toBe(0);
    expect(await signerOf(stdout, hash)).toBe(card.address);
    expect(stderr).toContain(`${pushPrompt}y\n`);
    expect(stderr).toEndWith(`${EMOJI.success} ${SIGN_MESSAGES.pushed(card.address)}\n`);
    expect(http.requests).toMatchObject([
      { url: `${queueService}/api/v1/multisig-transactions/${hash}` },
      {
        url: `${queueService}/api/v1/multisig-transactions/${hash}/signatures`,
        init: { body: JSON.stringify({ signatures: [stdout.trim()] }) },
      },
    ]);
  });

  it("asks for the Queue Service the first time, offering Safe's hosted one", async () => {
    const card = fakeCard();
    const http = new FakeHttp([signatureAdded(card.address, hash, fakeOwnerSignature())]);
    const { exitCode, stdout, stderr } = await signThenPush(card, ['y\r', '\r'], {
      http,
      config: { config: {} },
    });
    expect(exitCode).toBe(0);
    expect(await signerOf(stdout, hash)).toBe(card.address);
    expect(stderr.split(YUBIKEY_MESSAGES.pinPrompt)).toHaveLength(3);
    expect(stderr).toContain(SAFE_API_MESSAGES.queueServiceMissing);
    expect(http.requests[0]?.url).toStartWith('https://api.safe.global/queue/');
  });

  it.each([
    ['the answer yes', ['yes\r'], {}],
    ['an answer that is neither yes nor no', ['x\r'], {}],
    ['Ctrl+C at the question', ['\u0003'], {}],
    ['Ctrl+C at the Queue Service URL', ['y\r', '\u0003'], { config: {} }],
  ])('skips the push on %s, naming the command to push later, and succeeds', async (_name, push, config) => {
    const http = new FakeHttp([]);
    const card = fakeCard();
    const { exitCode, stdout, stderr } = await signThenPush(card, push, { http, config });
    expect(exitCode).toBe(0);
    expect(await signerOf(stdout, hash)).toBe(card.address);
    expect(stderr).toEndWith(`${SIGN_MESSAGES.notPushed(SIGN_MESSAGES.pushCommand(hash, stdout.trim()))}\n`);
    expect(http.requests).toStrictEqual([]);
  });

  it('ends on no, the default, sending nothing', async () => {
    const http = new FakeHttp([]);
    const { exitCode, stderr } = await signThenPush(fakeCard(), ['\r'], { http });
    expect(exitCode).toBe(0);
    expect(stderr).toEndWith(`${pushPrompt}\n`);
    expect(http.requests).toStrictEqual([]);
  });
});

describe('runSignCommand, push offer failed', () => {
  it('warns with the command to retry when the push fails, and still succeeds', async () => {
    const http = new FakeHttp([signedAnswer(fixture, 1, []), { error: new Error(faker.lorem.sentence()) }]);
    const config = { config: { queueService: fakeServiceUrl() } };
    const { exitCode, stdout, stderr } = await signThenPush(fakeCard(), ['y\r'], { http, config });
    expect(exitCode).toBe(0);
    expect(stderr).toContain(EMOJI.alert);
    expect(stderr).toEndWith(`Retry with: ${SIGN_MESSAGES.pushCommand(hash, stdout.trim())}\n`);
  });
});
