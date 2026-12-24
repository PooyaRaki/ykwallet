import { faker } from '@faker-js/faker';
import { runBtc } from '#src/testing/btc-run.ts';
import { FakeHttp } from '#src/testing/fake-http.ts';
import { fakeCard } from '#src/testing/fake-card.ts';
import { expect, describe, test as it } from 'vitest';
import { errorLine } from '#src/testing/screen-text.ts';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { fakeConfig } from '#src/testing/fake-config.ts';
import type { Run, FakeCard } from '#src/testing/testing.types.ts';
import type { FakeConfig } from '#src/testing/fake-services.types.ts';
import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import { BTC_SEND_MESSAGES } from '#src/modules/btc/send/send.messages.ts';
import { fakePin, fakeSerial, fakeReaderName } from '#src/testing/faker.ts';
import { feeAnswer, utxoAnswer, fundingAnswers, acceptedBroadcast } from '#src/testing/esplora-answers.ts';
import { fakeSats, fundOutput, fakeFeeRate, fakeP2wpkhAddress, fakeUnspentOutput } from '#src/testing/faker-bitcoin.ts';

/**
 * An encrypted online configuration and the card that holds its key.
 *
 * @returns {{ card: FakeCard; config: FakeConfig }} The card and the configuration.
 */
function configCard(): { card: FakeCard; config: FakeConfig } {
  const serial = fakeSerial();
  const config = fakeConfig({ serial, config: { mode: 'online' } });
  return { card: fakeCard({ serial, configKeyDo: config.store.held() }), config };
}

/**
 * Picks the second of two cards to send with, while the first holds the key of the encrypted configuration.
 *
 * @returns {Promise<{ run: Run; holder: FakeCard; signer: FakeCard; http: FakeHttp }>} The run, both cards, and the
 * network, which answers nothing.
 */
async function sendWithOtherCard(): Promise<{ run: Run; holder: FakeCard; signer: FakeCard; http: FakeHttp }> {
  const { card: holder, config } = configCard();
  const signer = fakeCard();
  // Discovery lists the readers by name, so the second name is choice 2.
  const names = faker.helpers.uniqueArray(fakeReaderName, 2).sort((left, right) => left.localeCompare(right));
  const readers = [holder, signer].map((card, index) => new FakeReader(names[index] ?? '', { card }));
  const http = new FakeHttp([]);
  const run = await runBtc(['send', fakeP2wpkhAddress('mainnet'), 'max'], [readers], [`${fakePin()}\r`, '2\r'], {
    http,
    configSources: config.sources,
  });
  return { run, holder, signer, http };
}

describe('runBtcSendCommand on signet', () => {
  it('warns that the same key signs for mainnet before asking', async () => {
    const serial = fakeSerial();
    const card = fakeCard({ serial });
    const funded = fundOutput(fakeUnspentOutput(), card.bitcoinPublicKey);
    const http = new FakeHttp([utxoAnswer([funded.output]), feeAnswer({ 3: 1 }), ...fundingAnswers([funded])]);
    const run = await runBtc(
      ['send', fakeP2wpkhAddress('signet'), 'max'],
      [[new FakeReader(fakeReaderName(), { card })]],
      ['y\r', 'n\r'],
      { http, config: { serial, config: { mode: 'online', bitcoin: { network: 'signet' } } } },
    );
    expect(run.stderr).toContain(BTC_SEND_MESSAGES.signetWarning);
  });
});

describe('runBtcSendCommand with an encrypted configuration', () => {
  it('sends with the card holding its key, after one PIN to unlock it and one to sign', async () => {
    const { card, config } = configCard();
    const reader = new FakeReader(fakeReaderName(), { card });
    const value = fakeSats(1_000_000n, 10_000_000n);
    const funded = fundOutput(fakeUnspentOutput({ value }), card.bitcoinPublicKey);
    const http = new FakeHttp([
      utxoAnswer([funded.output]),
      feeAnswer({ 3: fakeFeeRate() }),
      ...fundingAnswers([funded]),
      acceptedBroadcast(),
    ]);
    const typed = [`${fakePin()}\r`, 'y\r', 'y\r', `${fakePin()}\r`];
    const run = await runBtc(['send', fakeP2wpkhAddress('mainnet'), 'max'], [[reader]], typed, {
      http,
      configSources: config.sources,
    });
    expect(run.stderr.split(YUBIKEY_MESSAGES.pinPrompt)).toHaveLength(3);
    expect(run.exitCode).toBe(0);
    expect(card.headers).toContain('00880000');
  });

  it('refuses another card before asking the server anything', async () => {
    const { run, signer, holder, http } = await sendWithOtherCard();
    expect(run.exitCode).toBe(1);
    expect(run.stderr).toEndWith(errorLine(CONFIG_MESSAGES.signerNotConfigCard(holder.serial)));
    expect(http.requests).toStrictEqual([]);
    expect(signer.headers).not.toContain('00880000');
  });
});
