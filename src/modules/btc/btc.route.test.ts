import { faker } from '@faker-js/faker';
import { FakeHttp } from '#src/testing/fake-http.ts';
import { loaderOf } from '#src/testing/loader-of.ts';
import { expect, describe, test as it } from 'vitest';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { idleGuards } from '#src/testing/idle-guards.ts';
import type { BtcModule } from '#src/modules/btc/btc.types.ts';
import { createBtcRoute } from '#src/modules/btc/btc.route.ts';
import { BTC_MESSAGES } from '#src/modules/btc/btc.messages.ts';
import { createBtcModule } from '#src/modules/btc/btc.module.ts';
import { fakeP2wpkhAddress } from '#src/testing/faker-bitcoin.ts';
import { namesAndSummaries } from '#src/testing/names-and-summaries.ts';
import { BTC_SEND_MESSAGES } from '#src/modules/btc/send/send.messages.ts';
import { BTC_ADDRESS_MESSAGES } from '#src/modules/btc/address/address.messages.ts';
import { BTC_BALANCE_MESSAGES } from '#src/modules/btc/balance/balance.messages.ts';

/**
 * Builds the Bitcoin module over fakes that refuse any use: no randomness, a network that answers nothing.
 *
 * @returns {BtcModule} The module.
 */
function idleBtcModule(): BtcModule {
  return createBtcModule({
    stdout: new FakeOutput(),
    http: new FakeHttp([]).fetch,
    random: (): never => {
      throw new Error('no randomness in this test');
    },
  });
}

describe('createBtcRoute', () => {
  it('creates the btc group with its commands, in order', async () => {
    const route = createBtcRoute(loaderOf(idleBtcModule()), loaderOf(idleGuards().bitcoin));
    expect(route.kind).toBe('group');
    expect(route.summary).toBe(BTC_MESSAGES.summary);
    expect(await namesAndSummaries(route.children)).toStrictEqual([
      [['address'], BTC_ADDRESS_MESSAGES.summary],
      [['balance'], BTC_BALANCE_MESSAGES.summary],
      [['send'], BTC_SEND_MESSAGES.summary],
    ]);
  });

  it('checks the arguments of btc address without running it', async () => {
    const { check } = await idleBtcModule().address();
    expect(() => check([faker.string.alpha(8)])).toThrow(BTC_ADDRESS_MESSAGES.noArguments(BTC_ADDRESS_MESSAGES.usage));
  });

  it('checks the arguments of btc balance and btc send without running them', async () => {
    const module = idleBtcModule();
    const [balance, send] = await Promise.all([module.balance(), module.send()]);
    const word = faker.string.alpha(8);
    expect(() => balance.check([])).not.toThrow();
    expect(() => balance.check([word])).toThrow(BTC_BALANCE_MESSAGES.noArguments(BTC_BALANCE_MESSAGES.usage));
    expect(() => send.check([fakeP2wpkhAddress('mainnet'), 'max'])).not.toThrow();
    expect(() => send.check([word])).toThrow(BTC_SEND_MESSAGES.twoArguments(BTC_SEND_MESSAGES.usage));
  });
});
