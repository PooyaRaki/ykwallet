import { faker } from '@faker-js/faker';
import { FakeHttp } from '#src/testing/fake-http.ts';
import { expect, describe, test as it } from 'vitest';
import { request } from '#src/testing/safe-tx-fixture.ts';
import { visiblePrompt } from '#src/testing/screen-text.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { RawTerminal } from '#src/core/terminal/raw-terminal.ts';
import type { SafeTxFixture } from '#src/testing/testing.types.ts';
import { fakeConfig, boundConfig } from '#src/testing/fake-config.ts';
import { DEFAULT_SETTINGS } from '#src/core/config/config.constants.ts';
import { SAFE_API_MESSAGES } from '#src/modules/safe/api/api.messages.ts';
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
  const deps = { config: boundConfig(files), http: http.fetch, access: { io, configSlot: files.slot } };
  return { deps, http, screen: (): string => terminal.screen.text, settings: files.settings };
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
