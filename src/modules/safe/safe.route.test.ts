import { runSafe } from '#src/testing/safe-run.ts';
import { FakeHttp } from '#src/testing/fake-http.ts';
import { fakeCard } from '#src/testing/fake-card.ts';
import { loaderOf } from '#src/testing/loader-of.ts';
import { expect, describe, test as it } from 'vitest';
import { errorLine } from '#src/testing/screen-text.ts';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { cardReader } from '#src/testing/card-reader.ts';
import { fakeConfig } from '#src/testing/fake-config.ts';
import { idleGuards } from '#src/testing/idle-guards.ts';
import { request } from '#src/testing/safe-tx-fixture.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import type { FakeCard } from '#src/testing/testing.types.ts';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import type { SafeModule } from '#src/modules/safe/safe.types.ts';
import { createSafeRoute } from '#src/modules/safe/safe.route.ts';
import type { GroupRoute } from '#src/core/router/router.types.ts';
import { SAFE_MESSAGES } from '#src/modules/safe/safe.messages.ts';
import { createSafeModule } from '#src/modules/safe/safe.module.ts';
import type { FakeConfig } from '#src/testing/fake-services.types.ts';
import { PUSH_MESSAGES } from '#src/modules/safe/push/push.messages.ts';
import { SIGN_MESSAGES } from '#src/modules/safe/sign/sign.messages.ts';
import { namesAndSummaries } from '#src/testing/names-and-summaries.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import { SAFE_API_MESSAGES } from '#src/modules/safe/api/api.messages.ts';
import { FETCH_MESSAGES } from '#src/modules/safe/fetch/fetch.messages.ts';
import { signatureAdded, transactionAnswers } from '#src/testing/service-answers.ts';
import {
  fakePin,
  fakeHash,
  fakeSerial,
  fakeAddress,
  fakeChainId,
  fakeServiceUrl,
  fakeReaderNames,
  fakeSafeTxFixture,
  fakeOwnerSignature,
} from '#src/testing/faker.ts';

/** Every command that reaches a Safe service without signing. */
const SERVICE_COMMANDS: readonly { readonly words: readonly [keyof SafeModule, ...string[]] }[] = [
  { words: ['fetch', fakeHash(), '--chain-id', String(fakeChainId())] },
  { words: ['push', fakeHash(), fakeOwnerSignature()] },
];

/**
 * Builds the Safe module over a network that answers nothing.
 *
 * @returns {SafeModule} The module.
 */
function safeModule(): SafeModule {
  return createSafeModule({
    stdout: new FakeOutput(),
    http: new FakeHttp([]).fetch,
  });
}

/**
 * Builds the `safe` group as the app does, over that module and a computer without any card.
 *
 * @returns {GroupRoute} The group.
 */
function safeRoute(): GroupRoute {
  const guards = idleGuards();
  return createSafeRoute(loaderOf(safeModule()), loaderOf(guards.card), loaderOf(guards.signer));
}

describe('createSafeRoute', () => {
  it('creates the safe group with fetch, sign and push, in that order', async () => {
    const route = safeRoute();
    expect(route.kind).toBe('group');
    expect(route.summary).toBe(SAFE_MESSAGES.summary);
    expect(await namesAndSummaries(route.children)).toStrictEqual([
      [['fetch'], FETCH_MESSAGES.summary],
      [['sign'], SIGN_MESSAGES.summary],
      [['push'], PUSH_MESSAGES.summary],
    ]);
  });

  it('checks the arguments of fetch and push without running them', async () => {
    const { fetch, push } = safeModule();
    const { check: checkFetch } = await fetch();
    const { check: checkPush } = await push();
    expect(() => checkFetch([fakeHash(), '--chain-id', String(fakeChainId())])).not.toThrow();
    expect(() => checkFetch([fakeHash()])).not.toThrow();
    expect(() => checkFetch([])).toThrow(FETCH_MESSAGES.oneHash(FETCH_MESSAGES.usage));
    expect(() => checkPush([fakeHash(), fakeOwnerSignature()])).not.toThrow();
    expect(() => checkPush([fakeHash()])).toThrow(PUSH_MESSAGES.twoArguments(PUSH_MESSAGES.usage));
  });
});

describe('ykwallet safe fetch and push behind the PIN', () => {
  it.each(SERVICE_COMMANDS)('asks nothing and sends nothing until the PIN is right ($words.0)', async ({ words }) => {
    const http = new FakeHttp([]);
    const typed = ['y\r', `${fakePin()}\r`, `${fakePin()}\r`, 'yes\r', `${fakePin()}\r`];
    const run = await runSafe(words, [[cardReader({ wrongPins: 3 })]], typed, { http });
    expect({ exitCode: run.exitCode, stdout: run.stdout }).toStrictEqual({ exitCode: 1, stdout: '' });
    expect(run.stderr).toEndWith(errorLine(CARD_MESSAGES.pinBlocked));
    expect(run.stderr).not.toContain(SAFE_API_MESSAGES.urlLabel);
    expect(http.requests).toStrictEqual([]);
  });

  it.each(SERVICE_COMMANDS)('is refused without a terminal, before any card ($words.0)', async ({ words }) => {
    const run = await runSafe(words, [[cardReader()]], [], { terminal: new FakeTerminal(false) });
    expect(run.exitCode).toBe(1);
    expect(run.stderr).toBe(errorLine('This command must be run on an interactive terminal (stdin is not a TTY)'));
    expect(run.contexts).toStrictEqual([]);
  });
});

/**
 * Two cards: the first without a configuration, the second with one that names a Queue Service.
 *
 * @returns {{ readers: FakeReader[]; card: FakeCard; other: FakeCard; files: FakeConfig }} The readers, the first card,
 * the second, and the files.
 */
function cardBesideConfigured(): { readers: FakeReader[]; card: FakeCard; other: FakeCard; files: FakeConfig } {
  const serial = fakeSerial();
  const files = fakeConfig({ serial, config: { queueService: fakeServiceUrl() } });
  const other = fakeCard({ serial, configKeyDo: files.slot.held() });
  const card = fakeCard();
  const [first = '', second = ''] = fakeReaderNames(2);
  return { readers: [new FakeReader(first, { card }), new FakeReader(second, { card: other })], card, other, files };
}

describe('ykwallet safe fetch and push without their service', () => {
  it('fetch asks for both services, saves them and goes on, with one PIN', async () => {
    const fixture = fakeSafeTxFixture();
    const { hash } = request(fixture, { chainId: 1 });
    const typed = ['y\r', `${fakePin()}\r`, '\r', '\r'];
    const http = new FakeHttp(transactionAnswers(fixture, 1));
    const run = await runSafe(['fetch', hash], [[cardReader()]], typed, { http });
    expect(run.exitCode).toBe(0);
    expect(run.stderr.split(YUBIKEY_MESSAGES.pinPrompt)).toHaveLength(2);
    expect(run.stderr).toContain(SAFE_API_MESSAGES.queueServiceMissing);
    expect(run.stderr).toContain(SAFE_API_MESSAGES.txServiceMissing(1));
  });

  it('push saves the Queue Service on the card used, though another card has a configuration', async () => {
    const [hash, signature, owner] = [fakeHash(), fakeOwnerSignature(), fakeAddress()];
    const { readers, card, other, files } = cardBesideConfigured();
    const before = [files.text(), other.configKeyDo()];
    const http = new FakeHttp([signatureAdded(owner, hash, signature)]);
    const fakes = { http, configSources: files.sources };
    const run = await runSafe(['push', hash, signature], [readers], ['1\r', `${fakePin()}\r`, '\r'], fakes);
    expect({ exitCode: run.exitCode, stdout: run.stdout }).toStrictEqual({ exitCode: 0, stdout: `${owner}\n` });
    expect(run.stderr.split(YUBIKEY_MESSAGES.pinPrompt)).toHaveLength(2);
    expect(card.configKeyDo()).toHaveLength(64);
    expect([files.text(), other.configKeyDo()]).toStrictEqual(before);
  });
});
