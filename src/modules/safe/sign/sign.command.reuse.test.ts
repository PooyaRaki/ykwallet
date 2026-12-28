import type { Address } from 'viem';
import { faker } from '@faker-js/faker';
import { FakeHttp } from '#src/testing/fake-http.ts';
import { fakeCard } from '#src/testing/fake-card.ts';
import { expect, describe, test as it } from 'vitest';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { runSign, signerOf } from '#src/testing/sign-run.ts';
import { SIGN_MESSAGES } from '#src/modules/safe/sign/sign.messages.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import type { FakeHttpAnswer } from '#src/testing/fake-services.types.ts';
import { SAFE_API_MESSAGES } from '#src/modules/safe/api/api.messages.ts';
import { request, transactionJson } from '#src/testing/safe-tx-fixture.ts';
import { MAX_ERROR_DETAIL_LENGTH } from '#src/modules/safe/api/api.constants.ts';
import type { Run, FakeCard, SafeTxFixture } from '#src/testing/testing.types.ts';
import { signedAnswer, transactionAnswers } from '#src/testing/service-answers.ts';
import {
  fakePin,
  fakeHash,
  fakeBytes,
  otherForm,
  fakeAddress,
  fakeChainId,
  fakeReaderName,
  fakeServiceUrl,
  fakeSafeTxFixture,
  fakeSignatureOver,
  fakeOwnerSignature,
} from '#src/testing/faker.ts';

const fixture: SafeTxFixture = fakeSafeTxFixture();
const chainId = fakeChainId();
const queueService = fakeServiceUrl();
const txJson = JSON.stringify(transactionJson(fixture, { chainId }));
const { hash } = request(fixture, { chainId });
const pin = fakePin();
const lookupUrl = `${queueService}/api/v1/multisig-transactions/${hash}`;

/**
 * Runs `ykwallet safe sign` with a Queue Service set.
 *
 * @param {FakeCard} card - The card that signs.
 * @param {FakeHttp} http - The network.
 * @param {readonly string[]} [words] - How the transaction is given (default: as JSON).
 * @param {object} [settings] - The settings (default: the Queue Service).
 *
 * @returns {Promise<Run>} The run; everything a new signature needs is typed.
 */
async function sign(
  card: FakeCard,
  http: FakeHttp,
  words: readonly string[] = [txJson],
  settings: object = { queueService },
): Promise<Run> {
  return await runSign(
    [...words, '--signer', card.address],
    [[new FakeReader(fakeReaderName(), { card })]],
    [`${pin}\r`, 'sign\r', `${pin}\r`],
    { http, config: { config: settings, serial: card.serial } },
  );
}

/**
 * Tells whether the card made a new signature, after the review.
 *
 * @param {Run} run - The run.
 * @param {FakeCard} card - The card.
 *
 * @returns {Promise<boolean>} `true` when stdout is the card's signature, a touch was asked for and nothing was reused.
 */
async function isNewlySigned(run: Run, card: FakeCard): Promise<boolean> {
  return (
    run.exitCode === 0 &&
    (await signerOf(run.stdout, hash)) === card.address &&
    run.stderr.includes(YUBIKEY_MESSAGES.touchRequest) &&
    !run.stderr.includes(SIGN_MESSAGES.reused)
  );
}

describe('runSignCommand, signed before', () => {
  it('prints the signature the service holds, with the transaction', async () => {
    const privateKey = fakeBytes(32);
    const card = fakeCard({ privateKey });
    const signature = fakeSignatureOver(hash, privateKey);
    const http = new FakeHttp([signedAnswer(fixture, chainId, [{ owner: card.address, signature }])]);
    const { exitCode, stdout, stderr } = await sign(card, http);
    expect({ exitCode, stdout }).toStrictEqual({ exitCode: 0, stdout: `${signature}\n` });
    expect(stderr).toContain(`  safeTxHash:      ${hash}\n`);
    expect(stderr).toContain(SIGN_MESSAGES.reuseCheck);
    expect(stderr).toContain(SIGN_MESSAGES.reused);
    expect(http.requests).toMatchObject([{ url: lookupUrl, init: { method: 'GET' } }]);
  });

  it('asks for no confirmation, second PIN, touch or push', async () => {
    const privateKey = fakeBytes(32);
    const card = fakeCard({ privateKey });
    const confirmations = [{ owner: card.address, signature: fakeSignatureOver(hash, privateKey) }];
    const { stderr } = await sign(card, new FakeHttp([signedAnswer(fixture, chainId, confirmations)]));
    expect(stderr).not.toContain(SIGN_MESSAGES.confirmPrompt);
    expect(stderr).not.toContain(YUBIKEY_MESSAGES.touchRequest);
    expect(stderr).not.toContain(SIGN_MESSAGES.pushQuestion);
    expect(card.verifiedPins).toHaveLength(1);
  });

  it('reuses it for a transaction given by its safeTxHash too', async () => {
    const privateKey = fakeBytes(32);
    const card = fakeCard({ privateKey });
    const signature = fakeSignatureOver(hash, privateKey);
    const confirmations = [{ owner: card.address, signature }];
    const http = new FakeHttp(transactionAnswers(fixture, chainId, { confirmations }));
    const settings = { queueService, txServices: { [chainId]: fakeServiceUrl() } };
    const { exitCode, stdout } = await sign(card, http, [hash], settings);
    expect({ exitCode, stdout }).toStrictEqual({ exitCode: 0, stdout: `${signature}\n` });
  });

  it('finds its own signature among those of other owners', async () => {
    const privateKey = fakeBytes(32);
    const card = fakeCard({ privateKey });
    const signature = fakeSignatureOver(hash, privateKey);
    const confirmations = [
      null,
      { owner: fakeAddress() },
      { owner: fakeAddress(), signature: null },
      { owner: fakeAddress(), signature: `0x${fakeBytes(97).toString('hex')}` },
      { owner: fakeAddress(), signature: fakeSignatureOver(hash, fakeBytes(32)) },
      { owner: card.address, signature },
    ];
    const { stdout } = await sign(card, new FakeHttp([signedAnswer(fixture, chainId, confirmations)]));
    expect(stdout).toBe(`${signature}\n`);
  });

  it('prints the form the card gave when the service holds the other form of the signature', async () => {
    const privateKey = fakeBytes(32);
    const card = fakeCard({ privateKey });
    const signature = fakeSignatureOver(hash, privateKey);
    const held = [{ owner: card.address, signature: otherForm(signature) }];
    const { stdout } = await sign(card, new FakeHttp([signedAnswer(fixture, chainId, held)]));
    expect(stdout).toBe(`${signature}\n`);
  });
});

describe('runSignCommand, no signature to reuse', () => {
  it.each([
    ['nobody signed', (): object[] => []],
    [
      'another owner signed',
      (): object[] => [{ owner: fakeAddress(), signature: fakeSignatureOver(hash, fakeBytes(32)) }],
    ],
    [
      'its signature is over another hash',
      (owner: Address, key: Buffer): object[] => [{ owner, signature: fakeSignatureOver(fakeHash(), key) }],
    ],
    [
      'the signature under its name is not its own',
      (owner: Address): object[] => [{ owner, signature: fakeOwnerSignature() }],
    ],
    [
      'the signature under its name is on no curve point',
      (owner: Address): object[] => [{ owner, signature: `0x${'ff'.repeat(64)}1b` }],
    ],
  ])('signs when %s', async (_name, confirmations) => {
    const privateKey = fakeBytes(32);
    const card = fakeCard({ privateKey });
    const http = new FakeHttp([signedAnswer(fixture, chainId, confirmations(card.address, privateKey))]);
    const run = await sign(card, http);
    expect(await isNewlySigned(run, card)).toBe(true);
    expect(run.stderr).toContain(SIGN_MESSAGES.reuseNotFound);
  });

  it('says that it holds none when the service does not know the transaction', async () => {
    const card = fakeCard();
    const body = JSON.stringify({ detail: 'MultisigTransaction not found.' });
    const run = await sign(card, new FakeHttp([{ status: 404, body }]));
    expect(run.stderr).toContain(SIGN_MESSAGES.reuseNotFound);
    expect(await isNewlySigned(run, card)).toBe(true);
    expect(run.stderr).not.toContain(SIGN_MESSAGES.reuseUnknown(''));
  });

  it.each<[string, FakeHttpAnswer]>([
    ['cannot be reached', { error: new Error(faker.lorem.sentence()) }],
    ['answers with an error', { status: 500, body: '' }],
    ['has no such path', { status: 404, body: JSON.stringify({ detail: 'Not Found' }) }],
    ['is another server', { status: 404, body: `<h1>${faker.lorem.words()}</h1>` }],
    [
      'sends too many signatures',
      signedAnswer(
        fixture,
        chainId,
        faker.helpers.multiple(() => ({}), { count: 501 }),
      ),
    ],
    ['answers with something else', { status: 200, body: JSON.stringify({ confirmations: faker.lorem.word() }) }],
  ])('warns and signs when the service %s', async (_name, answer) => {
    const card = fakeCard();
    const run = await sign(card, new FakeHttp([answer]));
    expect(await isNewlySigned(run, card)).toBe(true);
    expect(run.stderr).toContain(SIGN_MESSAGES.reuseUnknown(''));
  });

  it.each<[string, unknown, string]>([
    ['hold none of its own', [{ owner: fakeAddress(), signature: fakeOwnerSignature() }], SIGN_MESSAGES.reuseNotFound],
    ['are missing', undefined, SIGN_MESSAGES.reuseUnknown('')],
    ['are something else', faker.lorem.word(), SIGN_MESSAGES.reuseUnknown('')],
  ])('signs a fetched transaction when the signatures sent with it %s', async (_name, confirmations, note) => {
    const card = fakeCard();
    const http = new FakeHttp(transactionAnswers(fixture, chainId, { confirmations }));
    const settings = { queueService, txServices: { [chainId]: fakeServiceUrl() } };
    const run = await sign(card, http, [hash], settings);
    expect(await isNewlySigned(run, card)).toBe(true);
    expect(run.stderr).toContain(note);
    expect(http.requests).toHaveLength(2);
  });

  it('keeps the hint to check the API key after a long answer', async () => {
    const body = JSON.stringify({ message: faker.string.alpha(MAX_ERROR_DETAIL_LENGTH) });
    const { stderr } = await sign(fakeCard(), new FakeHttp([{ status: 401, body }]));
    expect(stderr).toContain(SAFE_API_MESSAGES.apiKeyHint);
  });

  it('says so, uses no network and asks for no service when none is set', async () => {
    const card = fakeCard();
    const http = new FakeHttp([]);
    const run = await sign(card, http, [txJson], {});
    expect(await isNewlySigned(run, card)).toBe(true);
    expect(run.stderr).toContain(SIGN_MESSAGES.reuseNoService);
    expect(http.requests).toStrictEqual([]);
  });
});
