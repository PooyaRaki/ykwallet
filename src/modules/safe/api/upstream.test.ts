import { faker } from '@faker-js/faker';
import { FakeHttp } from '#src/testing/fake-http.ts';
import { expect, describe, test as it } from 'vitest';
import { request } from '#src/testing/safe-tx-fixture.ts';
import { visiblePrompt } from '#src/testing/screen-text.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { RawTerminal } from '#src/core/terminal/raw-terminal.ts';
import type { SafeTxFixture } from '#src/testing/testing.types.ts';
import { SAFE_API_MESSAGES } from '#src/modules/safe/api/api.messages.ts';
import { DEFAULT_CONFIG_FILE } from '#src/core/config/config.constants.ts';
import { fakeConfig, fakeConfigModule } from '#src/testing/fake-config.ts';
import { InputCancelledError } from '#src/core/terminal/input-cancelled-error.ts';
import { signatureAdded, transactionAnswers } from '#src/testing/service-answers.ts';
import type { FakeHttpAnswer, FakeConfigOptions } from '#src/testing/fake-services.types.ts';
import { postUpstreamSignature, fetchUpstreamTransaction } from '#src/modules/safe/api/upstream.ts';
import {
  fakeHash,
  fakeApiKey,
  fakeAddress,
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
 * @param {readonly string[] | undefined} typed - Keystrokes for each prompt, in order; `undefined` for no terminal.
 *
 * @returns {object} The dependencies, the fakes to check, and the configuration file's text.
 */
function upstream(
  options: FakeConfigOptions,
  answers: readonly FakeHttpAnswer[],
  typed: readonly string[] | undefined,
): {
  deps: Parameters<typeof fetchUpstreamTransaction>[0];
  http: FakeHttp;
  screen: () => string;
  text: () => string | undefined;
} {
  const { sources, text } = fakeConfig(options);
  const http = new FakeHttp(answers);
  const terminal = new FakeTerminal();
  const typedKeys: readonly string[] = typed ?? [];
  for (const keys of typedKeys) {
    terminal.willType(keys);
  }
  const prompts =
    typed === undefined
      ? undefined
      : {
          io: {
            terminal: RawTerminal.open(terminal, { onInterrupt: () => undefined, drainMs: 0 }),
            stderr: terminal.screen,
          },
          guard: (): (() => void) => (): void => undefined,
        };
  const deps = { config: fakeConfigModule(sources), http: http.fetch, prompts };
  return { deps, http, screen: (): string => terminal.screen.text, text };
}

describe('fetchUpstreamTransaction', () => {
  it.each([
    ['no configuration file', undefined],
    ['the offline mode', { mode: 'offline', txServices: { 1: fakeServiceUrl() } }],
  ])('refuses with %s, naming the command that goes online', async (_name, config) => {
    const { deps, http } = upstream({ config }, [], []);
    const asked = { safeTxHash: fakeHash(), chainId: 1 };
    await expect(fetchUpstreamTransaction(deps, asked)).rejects.toThrow(SAFE_API_MESSAGES.offline);
    expect(http.requests).toStrictEqual([]);
  });

  it("offers Safe's hosted service for a known chain, and saves it", async () => {
    const { hash } = request(fixture, { chainId: 1 });
    const { deps, http, screen, text } = upstream({ config: { mode: 'online' } }, transactionAnswers(fixture), ['\r']);
    const service = 'https://api.safe.global/tx-service/eth';
    expect((await fetchUpstreamTransaction(deps, { safeTxHash: hash, chainId: 1 })).safeTxHash).toBe(hash);
    expect(screen()).toContain(
      visiblePrompt(SAFE_API_MESSAGES.urlPrompt(SAFE_API_MESSAGES.txServicePrompt(1), service)),
    );
    expect(http.requests[0]?.url).toStartWith(`${service}/`);
    expect(JSON.parse(text() ?? '')).toStrictEqual({
      mode: 'online',
      txServices: { 1: service },
      bitcoin: DEFAULT_CONFIG_FILE.bitcoin,
    });
  });

  it('asks again after a URL it refuses, and reminds of the API key', async () => {
    const chainId = fakeUnhostedChainId();
    const service = fakeServiceUrl();
    const { hash } = request(fixture, { chainId });
    const typed = [`ftp://${faker.internet.domainName()}\r`, `${service}\r`];
    const { deps, screen, text } = upstream({ config: { mode: 'online' } }, transactionAnswers(fixture), typed);
    await fetchUpstreamTransaction(deps, { safeTxHash: hash, chainId });
    expect(screen()).toContain(SAFE_API_MESSAGES.invalidUrl('must be an https URL (plain http only for localhost)'));
    expect(screen()).toContain(SAFE_API_MESSAGES.apiKeyReminder);
    expect(JSON.parse(text() ?? '')).toMatchObject({ txServices: { [chainId]: service } });
  });

  it('refuses a chain without a service when there is no terminal to ask on', async () => {
    const chainId = fakeUnhostedChainId();
    const { deps } = upstream({ config: { mode: 'online' } }, [], undefined);
    await expect(fetchUpstreamTransaction(deps, { safeTxHash: fakeHash(), chainId })).rejects.toThrow(
      SAFE_API_MESSAGES.noTxService(chainId),
    );
  });

  it('saves nothing when the question is cancelled', async () => {
    const { deps, text } = upstream({ config: { mode: 'online' } }, [], ['\u0003']);
    const asked = { safeTxHash: fakeHash(), chainId: fakeUnhostedChainId() };
    await expect(fetchUpstreamTransaction(deps, asked)).rejects.toBeInstanceOf(InputCancelledError);
    expect(text()).toBe(JSON.stringify({ mode: 'online' }));
  });
});

describe('postUpstreamSignature', () => {
  it("offers Safe's hosted Queue Service, saves it, and needs no reminder with an API key set", async () => {
    const owner = fakeAddress();
    const safeTxHash = fakeHash();
    const signature = fakeOwnerSignature();
    const options = { config: { mode: 'online' }, environment: { YKWALLET_API_KEY: fakeApiKey() } };
    const { deps, http, screen, text } = upstream(options, [signatureAdded(owner, safeTxHash, signature)], ['\r']);
    expect(await postUpstreamSignature(deps, { safeTxHash, signature })).toStrictEqual([owner]);
    expect(http.requests[0]?.url).toStartWith('https://api.safe.global/queue/');
    expect(screen()).not.toContain(SAFE_API_MESSAGES.apiKeyReminder);
    expect(JSON.parse(text() ?? '')).toMatchObject({ queueService: 'https://api.safe.global/queue' });
  });

  it('refuses without a Queue Service when there is no terminal to ask on', async () => {
    const { deps } = upstream({ config: { mode: 'online' } }, [], undefined);
    const signed = { safeTxHash: fakeHash(), signature: fakeOwnerSignature() };
    await expect(postUpstreamSignature(deps, signed)).rejects.toThrow(SAFE_API_MESSAGES.noQueueService);
  });

  it('refuses in offline mode', async () => {
    const { deps } = upstream({ config: { queueService: fakeServiceUrl() } }, [], []);
    const signed = { safeTxHash: fakeHash(), signature: fakeOwnerSignature() };
    await expect(postUpstreamSignature(deps, signed)).rejects.toThrow(SAFE_API_MESSAGES.offline);
  });
});
