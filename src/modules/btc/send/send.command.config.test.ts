import { runBtc } from '#src/testing/btc-run.ts';
import { FakeHttp } from '#src/testing/fake-http.ts';
import { fakeCard } from '#src/testing/fake-card.ts';
import { expect, describe, test as it } from 'vitest';
import { errorLine } from '#src/testing/screen-text.ts';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { fakeConfig } from '#src/testing/fake-config.ts';
import type { BtcModule } from '#src/modules/btc/btc.types.ts';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import type { Run, FakeCard } from '#src/testing/testing.types.ts';
import { p2wpkhAddress } from '#src/core/crypto/bitcoin-address.ts';
import type { FakeConfig } from '#src/testing/fake-services.types.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import type { BitcoinNetwork } from '#src/shared/bitcoin/bitcoin.types.ts';
import { BTC_SEND_MESSAGES } from '#src/modules/btc/send/send.messages.ts';
import { fakePin, fakeSerial, fakeReaderName, fakeReaderNames } from '#src/testing/faker.ts';
import { feeAnswer, utxoAnswer, fundingAnswers, acceptedBroadcast } from '#src/testing/esplora-answers.ts';
import { fakeSats, fundOutput, fakeFeeRate, fakeP2wpkhAddress, fakeUnspentOutput } from '#src/testing/faker-bitcoin.ts';

/**
 * An encrypted configuration on signet and the card that holds its key.
 *
 * @returns {{ card: FakeCard; config: FakeConfig }} The card and the configuration.
 */
function configCard(): { card: FakeCard; config: FakeConfig } {
  const serial = fakeSerial();
  const config = fakeConfig({ serial, config: { bitcoin: { network: 'signet' } } });
  return { card: fakeCard({ serial, configKeyDo: config.slot.held() }), config };
}

/**
 * Sends everything a card holds, with the configurations on the run's cards.
 *
 * @param {{ card: FakeCard; config: FakeConfig }} sender - The card that pays, and the configuration files.
 * @param {BitcoinNetwork} network - The network the card's configuration names.
 * @param {FakeCard[]} [others] - Other cards connected, after the sender in the list.
 *
 * @returns {Promise<{ run: Run; http: FakeHttp }>} The run and the network.
 */
async function sendAll(
  sender: { card: FakeCard; config: FakeConfig },
  network: BitcoinNetwork,
  others: FakeCard[] = [],
): Promise<{ run: Run; http: FakeHttp }> {
  const { card, config } = sender;
  const names = fakeReaderNames(1 + others.length);
  const readers = [card, ...others].map((each, index) => new FakeReader(names[index] ?? '', { card: each }));
  const funded = fundOutput(fakeUnspentOutput({ value: fakeSats(1_000_000n, 10_000_000n) }), card.bitcoinPublicKey);
  const http = new FakeHttp([
    utxoAnswer([funded.output]),
    feeAnswer({ 3: fakeFeeRate() }),
    ...fundingAnswers([funded]),
    acceptedBroadcast(),
  ]);
  const choice = others.length === 0 ? 'y\r' : '1\r';
  const typed = [choice, `${fakePin()}\r`, 'y\r', `${fakePin()}\r`];
  const args = ['send', fakeP2wpkhAddress(network), 'max'] as const;
  const run = await runBtc(args, [readers], typed, { http, configSources: config.sources });
  return { run, http };
}

describe('runBtcSendCommand with an encrypted configuration', () => {
  it('sends on the network it names after two PINs, warning that the same key signs for mainnet', async () => {
    const sender = configCard();
    const { run } = await sendAll(sender, 'signet');
    expect(run.exitCode).toBe(0);
    expect(run.stderr.split(YUBIKEY_MESSAGES.pinPrompt)).toHaveLength(3);
    expect(run.stderr).toContain(BTC_SEND_MESSAGES.signetWarning);
    expect(sender.card.headers).toContain('00880000');
  });

  it('sends with a card that has none, on the defaults, while another card has one', async () => {
    const { card: other, config } = configCard();
    const card = fakeCard();
    const { run } = await sendAll({ card, config }, 'mainnet', [other]);
    expect(run.exitCode).toBe(0);
    expect(run.stderr.split(YUBIKEY_MESSAGES.pinPrompt)).toHaveLength(3);
    expect(run.stderr).not.toContain(BTC_SEND_MESSAGES.signetWarning);
    expect(card.headers).toContain('00880000');
    expect(other.verifiedPins).toStrictEqual([]);
  });
});

describe('ykwallet btc with a PIN the card refuses', () => {
  it.each<{ words: readonly [keyof BtcModule, ...string[]] }>([
    { words: ['address'] },
    { words: ['balance'] },
    { words: ['send', fakeP2wpkhAddress('mainnet'), 'max'] },
  ])('shows no address and asks the server nothing ($words.0)', async ({ words }) => {
    const card = fakeCard({ wrongPins: 3 });
    const http = new FakeHttp([]);
    const typed = ['y\r', `${fakePin()}\r`, `${fakePin()}\r`, 'yes\r', `${fakePin()}\r`];
    const run = await runBtc(words, [[new FakeReader(fakeReaderName(), { card })]], typed, { http });
    expect({ exitCode: run.exitCode, stdout: run.stdout }).toStrictEqual({ exitCode: 1, stdout: '' });
    expect(run.stderr).toEndWith(errorLine(CARD_MESSAGES.pinBlocked));
    expect(run.stderr).not.toContain(p2wpkhAddress(card.bitcoinPublicKey, 'mainnet'));
    expect(http.requests).toStrictEqual([]);
  });
});
