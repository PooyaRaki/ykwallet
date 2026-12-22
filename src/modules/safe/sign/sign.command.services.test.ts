import { faker } from '@faker-js/faker';
import { FakeHttp } from '#src/testing/fake-http.ts';
import { fakeCard } from '#src/testing/fake-card.ts';
import { expect, describe, test as it } from 'vitest';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { visiblePrompt } from '#src/testing/screen-text.ts';
import { runSign, signerOf } from '#src/testing/sign-run.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { SIGN_MESSAGES } from '#src/modules/safe/sign/sign.messages.ts';
import { SAFE_API_MESSAGES } from '#src/modules/safe/api/api.messages.ts';
import { request, transactionJson } from '#src/testing/safe-tx-fixture.ts';
import type { FakeConfigOptions } from '#src/testing/fake-services.types.ts';
import type { Run, FakeCard, SafeTxFixture } from '#src/testing/testing.types.ts';
import { signatureAdded, transactionAnswers } from '#src/testing/service-answers.ts';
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
 * Signs the fixture's transaction offline-given (as JSON), then answers the push question.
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
    ['sign\r', `${pin}\r`],
    { ...services, config: { ...services.config, serial: card.serial }, push },
  );
}

describe('runSignCommand, by safeTxHash', () => {
  it('fetches the transaction in online mode, then signs that hash', async () => {
    const chainId = fakeChainId();
    const txService = fakeServiceUrl();
    const { hash: safeTxHash } = request(fixture, { chainId });
    const card = fakeCard();
    const http = new FakeHttp(transactionAnswers(fixture));
    const { exitCode, stdout, contexts } = await runSign(
      [safeTxHash, '--chain-id', String(chainId), '--signer', card.address],
      [[new FakeReader(fakeReaderName(), { card })]],
      ['sign\r', `${pin}\r`],
      { http, config: { config: { mode: 'online', txServices: { [chainId]: txService } }, serial: card.serial } },
    );
    expect(exitCode).toBe(0);
    expect(await signerOf(stdout, safeTxHash)).toBe(card.address);
    expect(http.requests.map(({ url }) => url)).toStrictEqual([
      `${txService}/api/v2/multisig-transactions/${safeTxHash}/`,
      `${txService}/api/v1/safes/${fixture.safeAddress}/`,
    ]);
    expect(contexts).toHaveLength(2);
  });

  it('refuses a transaction that does not hash to the hash asked for, before touching a card', async () => {
    const chainId = fakeChainId();
    const asked = fakeHash();
    const { hash: computed } = request(fixture, { chainId });
    const config = { mode: 'online', txServices: { [chainId]: fakeServiceUrl() } };
    const { exitCode, stdout, stderr, contexts } = await runSign([asked, '--chain-id', String(chainId)], [[]], [], {
      http: new FakeHttp(transactionAnswers(fixture)),
      config: { config },
    });
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toContain(SAFE_API_MESSAGES.hashMismatch(asked, computed));
    expect(contexts).toStrictEqual([]);
  });

  it('refuses in offline mode, naming the command that goes online, before touching a card', async () => {
    const http = new FakeHttp([]);
    const { exitCode, stderr, contexts } = await runSign([fakeHash(), '--chain-id', String(fakeChainId())], [[]], [], {
      http,
    });
    expect(exitCode).toBe(1);
    expect(stderr).toContain(SAFE_API_MESSAGES.offline);
    expect(http.requests).toStrictEqual([]);
    expect(contexts).toStrictEqual([]);
  });
});

describe('runSignCommand, push offer', () => {
  it('adds the printed signature to the Queue Service on yes, and names the owner it is from', async () => {
    const card = fakeCard();
    const queueService = fakeServiceUrl();
    const http = new FakeHttp([signatureAdded(card.address, hash, fakeOwnerSignature())]);
    const config = { config: { mode: 'online', queueService } };
    const { exitCode, stdout, stderr } = await signThenPush(card, ['y\r'], { http, config });
    expect(exitCode).toBe(0);
    expect(await signerOf(stdout, hash)).toBe(card.address);
    expect(stderr).toContain(`${pushPrompt}y\n`);
    expect(stderr).toEndWith(`${EMOJI.success} ${SIGN_MESSAGES.pushed(card.address)}\n`);
    expect(http.requests).toMatchObject([
      {
        url: `${queueService}/api/v1/multisig-transactions/${hash}/signatures`,
        init: { body: JSON.stringify({ signatures: [stdout.trim()] }) },
      },
    ]);
  });

  it("asks for the Queue Service the first time, offering Safe's hosted one", async () => {
    const card = fakeCard();
    const http = new FakeHttp([signatureAdded(card.address, hash, fakeOwnerSignature())]);
    const { exitCode, stderr } = await signThenPush(card, ['y\r', '\r'], {
      http,
      config: { config: { mode: 'online' } },
    });
    expect(exitCode).toBe(0);
    expect(stderr).toContain(SAFE_API_MESSAGES.queueServiceMissing);
    expect(http.requests[0]?.url).toStartWith('https://api.safe.global/queue/');
  });

  it.each([
    ['the answer yes', ['yes\r'], {}],
    ['an answer that is neither yes nor no', ['x\r'], {}],
    ['Ctrl+C at the question', ['\u0003'], {}],
    ['Ctrl+C at the Queue Service URL', ['y\r', '\u0003'], { config: { mode: 'online' } }],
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

describe('runSignCommand, push offer declined or failed', () => {
  it('refuses a yes in offline mode, naming the command that goes online and the one to push later', async () => {
    const http = new FakeHttp([]);
    const { exitCode, stdout, stderr } = await signThenPush(fakeCard(), ['y\r'], { http });
    expect(exitCode).toBe(0);
    expect(stderr).toContain(SAFE_API_MESSAGES.offline);
    expect(stderr).toEndWith(`Retry with: ${SIGN_MESSAGES.pushCommand(hash, stdout.trim())}\n`);
    expect(http.requests).toStrictEqual([]);
  });

  it('warns with the command to retry when the push fails, and still succeeds', async () => {
    const http = new FakeHttp([{ error: new Error(faker.lorem.sentence()) }]);
    const config = { config: { mode: 'online', queueService: fakeServiceUrl() } };
    const { exitCode, stdout, stderr } = await signThenPush(fakeCard(), ['y\r'], { http, config });
    expect(exitCode).toBe(0);
    expect(stderr).toContain(EMOJI.alert);
    expect(stderr).toEndWith(`Retry with: ${SIGN_MESSAGES.pushCommand(hash, stdout.trim())}\n`);
  });
});
