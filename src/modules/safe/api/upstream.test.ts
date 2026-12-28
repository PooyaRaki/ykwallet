import { zeroAddress } from 'viem';
import { faker } from '@faker-js/faker';
import { FakeHttp } from '#src/testing/fake-http.ts';
import { expect, describe, test as it } from 'vitest';
import { request } from '#src/testing/safe-tx-fixture.ts';
import { visiblePrompt } from '#src/testing/screen-text.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { RawTerminal } from '#src/core/terminal/raw-terminal.ts';
import type { SafeTxFixture } from '#src/testing/testing.types.ts';
import { fakeConfig, boundConfig } from '#src/testing/fake-config.ts';
import { SAFE_TX_MESSAGES } from '#src/modules/safe/tx/tx.messages.ts';
import { DEFAULT_SETTINGS } from '#src/core/config/config.constants.ts';
import { SAFE_API_MESSAGES } from '#src/modules/safe/api/api.messages.ts';
import { InputCancelledError } from '#src/core/terminal/input-cancelled-error.ts';
import type { FakeHttpAnswer, FakeConfigOptions } from '#src/testing/fake-services.types.ts';
import { queuedAnswers, signatureAdded, transactionAnswers } from '#src/testing/service-answers.ts';
import {
  postUpstreamSignature,
  fetchUpstreamTransaction,
  fetchUpstreamQueuedTransaction,
} from '#src/modules/safe/api/upstream.ts';
import {
  fakeHash,
  fakeApiKey,
  fakeAddress,
  fakeChainId,
  fakeServiceUrl,
  fakeSafeTxFixture,
  fakeOwnerSignature,
  fakeUnhostedChainId,
} from '#src/testing/faker.ts';

const fixture: SafeTxFixture = fakeSafeTxFixture();

/**
 * Builds the dependencies of a Safe service call on fakes.
 *
 * @param {FakeConfigOptions} options - The configuration file and the environment.
 * @param {readonly FakeHttpAnswer[]} answers - The services' answers, in order.
 * @param {readonly string[]} typed - Keystrokes for each prompt, in order.
 *
 * @returns {object} The dependencies, the fakes to check, and the settings as saved.
 */
function upstream(
  options: FakeConfigOptions,
  answers: readonly FakeHttpAnswer[],
  typed: readonly string[],
): {
  deps: Parameters<typeof fetchUpstreamTransaction>[0];
  http: FakeHttp;
  screen: () => string;
  settings: () => unknown;
} {
  const files = fakeConfig(options);
  const http = new FakeHttp(answers);
  const terminal = new FakeTerminal();
  for (const keys of typed) {
    terminal.willType(keys);
  }
  const io = {
    terminal: RawTerminal.open(terminal, { onInterrupt: () => undefined, drainMs: 0 }),
    stderr: terminal.screen,
  };
  const deps = { http: http.fetch, wallet: { io, settings: boundConfig(files) } };
  return { deps, http, screen: (): string => terminal.screen.text, settings: files.settings };
}

/**
 * A configuration with a Queue Service, and the Transaction Service of one chain.
 *
 * @param {number} chainId - The chain.
 *
 * @returns {FakeConfigOptions} The configuration file.
 */
function configured(chainId: number): FakeConfigOptions {
  return { config: { queueService: fakeServiceUrl(), txServices: { [chainId]: fakeServiceUrl() } } };
}

describe('fetchUpstreamTransaction', () => {
  it("offers Safe's hosted service for a known chain, and saves it", async () => {
    const { hash } = request(fixture, { chainId: 1 });
    const { deps, http, screen, settings } = upstream({ config: {} }, transactionAnswers(fixture), ['\r']);
    const service = 'https://api.safe.global/tx-service/eth';
    expect((await fetchUpstreamTransaction(deps, { safeTxHash: hash, chainId: 1 })).safeTxHash).toBe(hash);
    expect(screen()).toContain(
      visiblePrompt(SAFE_API_MESSAGES.urlPrompt(SAFE_API_MESSAGES.txServicePrompt(1), service)),
    );
    expect(http.requests[0]?.url).toStartWith(`${service}/`);
    expect(settings()).toStrictEqual({
      txServices: { 1: service },
      bitcoin: DEFAULT_SETTINGS.bitcoin,
    });
  });

  it('asks again after a URL it refuses, and reminds of the API key', async () => {
    const chainId = fakeUnhostedChainId();
    const service = fakeServiceUrl();
    const { hash } = request(fixture, { chainId });
    const typed = [`ftp://${faker.internet.domainName()}\r`, `${service}\r`];
    const { deps, screen, settings } = upstream({ config: {} }, transactionAnswers(fixture), typed);
    await fetchUpstreamTransaction(deps, { safeTxHash: hash, chainId });
    expect(screen()).toContain(SAFE_API_MESSAGES.invalidUrl('must be an https URL (plain http only for localhost)'));
    expect(screen()).toContain(SAFE_API_MESSAGES.apiKeyReminder);
    expect(settings()).toMatchObject({ txServices: { [chainId]: service } });
  });

  it('saves nothing when the question is cancelled', async () => {
    const { deps, settings } = upstream({ config: {} }, [], ['\u0003']);
    const asked = { safeTxHash: fakeHash(), chainId: fakeUnhostedChainId() };
    await expect(fetchUpstreamTransaction(deps, asked)).rejects.toBeInstanceOf(InputCancelledError);
    expect(settings()).toStrictEqual({});
  });
});

describe('fetchUpstreamQueuedTransaction', () => {
  it('asks for the Queue Service, then for the Transaction Service of the chain it names, and saves both', async () => {
    const { hash } = request(fixture, { chainId: 1 });
    const { deps, http, screen, settings } = upstream({ config: {} }, queuedAnswers(fixture, 1), ['\r', '\r']);
    const json = await fetchUpstreamQueuedTransaction(deps, { safeTxHash: hash, chainId: undefined });
    expect(json).toMatchObject({ chainId: 1, safeVersion: '1.4.1', safeTxHash: hash });
    expect(screen()).toContain(`${SAFE_API_MESSAGES.txServiceMissing(1)}\n${SAFE_API_MESSAGES.safeVersionNeeded}\n`);
    expect(http.requests.map(({ url }) => url)).toStrictEqual([
      `https://api.safe.global/queue/api/v1/multisig-transactions/${hash}`,
      `https://api.safe.global/tx-service/eth/api/v1/safes/${fixture.safeAddress}/`,
    ]);
    expect(settings()).toMatchObject({
      queueService: 'https://api.safe.global/queue',
      txServices: { 1: 'https://api.safe.global/tx-service/eth' },
    });
  });

  it('takes a transaction on the chain named, and reads a null recipient as the zero address', async () => {
    const chainId = fakeChainId();
    const { hash } = request(fixture, { chainId, to: zeroAddress });
    const { deps } = upstream(configured(chainId), queuedAnswers(fixture, chainId, { to: null }), []);
    const json = await fetchUpstreamQueuedTransaction(deps, { safeTxHash: hash, chainId });
    expect(json).toMatchObject({ chainId, to: zeroAddress, safeTxHash: hash });
  });
});

describe('fetchUpstreamQueuedTransaction refusals', () => {
  it('refuses a transaction on another chain than the one named, before asking its Transaction Service', async () => {
    const chainId = fakeChainId();
    const { hash } = request(fixture, { chainId });
    const { deps, http } = upstream(configured(chainId), queuedAnswers(fixture, chainId), []);
    await expect(fetchUpstreamQueuedTransaction(deps, { safeTxHash: hash, chainId: chainId + 1 })).rejects.toThrow(
      SAFE_API_MESSAGES.chainMismatch(hash, chainId + 1, chainId),
    );
    expect(http.requests).toHaveLength(1);
  });

  it('refuses a chain id the service changed, before asking for, saving or calling a service of that chain', async () => {
    const chainId = fakeChainId();
    const { hash } = request(fixture, { chainId });
    const { hash: changed } = request(fixture, { chainId: chainId + 1 });
    const config = { queueService: fakeServiceUrl() };
    const { deps, http, screen, settings } = upstream({ config }, queuedAnswers(fixture, chainId + 1), []);
    await expect(fetchUpstreamQueuedTransaction(deps, { safeTxHash: hash, chainId: undefined })).rejects.toThrow(
      SAFE_API_MESSAGES.hashMismatch(SAFE_API_MESSAGES.queueServiceName, hash, changed),
    );
    expect(http.requests).toHaveLength(1);
    expect(screen()).toBe('');
    expect(settings()).toStrictEqual(config);
  });

  it('refuses a Safe older than 1.3.0, naming the Transaction Service its version came from', async () => {
    const chainId = fakeChainId();
    const { hash } = request(fixture, { chainId });
    const { deps } = upstream(configured(chainId), queuedAnswers(fixture, chainId, {}, '1.2.0'), []);
    await expect(fetchUpstreamQueuedTransaction(deps, { safeTxHash: hash, chainId })).rejects.toThrow(
      `Invalid ${SAFE_API_MESSAGES.safeContext}: ✖ ${SAFE_TX_MESSAGES.safeVersionRange}`,
    );
  });

  it('refuses a transaction that is already executed', async () => {
    const [chainId, safeTxHash] = [fakeChainId(), fakeHash()];
    const answers = queuedAnswers(fixture, chainId, { txHash: fakeHash() });
    const { deps, http } = upstream(configured(chainId), answers, []);
    await expect(fetchUpstreamQueuedTransaction(deps, { safeTxHash, chainId: undefined })).rejects.toThrow(
      SAFE_API_MESSAGES.executed(safeTxHash),
    );
    expect(http.requests).toHaveLength(1);
  });

  it.each([
    ['no chain id', { chainId: null }],
    ['a chain id that is no number', { chainId: faker.lorem.word() }],
  ])('refuses an answer with %s', async (_name, overrides) => {
    const chainId = fakeChainId();
    const { deps } = upstream(configured(chainId), queuedAnswers(fixture, chainId, overrides), []);
    const asked = { safeTxHash: fakeHash(), chainId: undefined };
    await expect(fetchUpstreamQueuedTransaction(deps, asked)).rejects.toThrow(
      `Invalid ${SAFE_API_MESSAGES.transactionContext(SAFE_API_MESSAGES.queueServiceName)}: `,
    );
  });
});

describe('postUpstreamSignature', () => {
  it("offers Safe's hosted Queue Service, saves it, and needs no reminder with an API key set", async () => {
    const owner = fakeAddress();
    const safeTxHash = fakeHash();
    const signature = fakeOwnerSignature();
    const options = { config: {}, environment: { YKWALLET_API_KEY: fakeApiKey() } };
    const { deps, http, screen, settings } = upstream(options, [signatureAdded(owner, safeTxHash, signature)], ['\r']);
    expect(await postUpstreamSignature(deps, { safeTxHash, signature })).toStrictEqual([owner]);
    expect(http.requests[0]?.url).toStartWith('https://api.safe.global/queue/');
    expect(screen()).not.toContain(SAFE_API_MESSAGES.apiKeyReminder);
    expect(settings()).toMatchObject({ queueService: 'https://api.safe.global/queue' });
  });
});
