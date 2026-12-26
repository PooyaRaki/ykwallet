import { faker } from '@faker-js/faker';
import { runBtc } from '#src/testing/btc-run.ts';
import { FakeHttp } from '#src/testing/fake-http.ts';
import { fakeCard } from '#src/testing/fake-card.ts';
import { expect, describe, test as it } from 'vitest';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { formatBtc } from '#src/modules/btc/tx/amount.ts';
import { utxoAnswer } from '#src/testing/esplora-answers.ts';
import { fakeUnspentOutput } from '#src/testing/faker-bitcoin.ts';
import type { Run, FakeCard } from '#src/testing/testing.types.ts';
import { p2wpkhAddress } from '#src/core/crypto/bitcoin-address.ts';
import type { UnspentOutput } from '#src/modules/btc/tx/tx.types.ts';
import { BTC_TX_MESSAGES } from '#src/modules/btc/tx/tx.messages.ts';
import type { BitcoinNetwork } from '#src/shared/bitcoin/bitcoin.types.ts';
import { fakePin, fakeReaderName, fakeServiceUrl } from '#src/testing/faker.ts';
import { BTC_BALANCE_MESSAGES } from '#src/modules/btc/balance/balance.messages.ts';
import { totalValue, byValueDescending } from '#src/modules/btc/tx/unspent-outputs.ts';

/**
 * Runs `ykwallet btc balance` over one fake card and an Esplora server listing outputs.
 *
 * @param {readonly UnspentOutput[]} outputs - What the server lists.
 * @param {BitcoinNetwork} [network] - The configured network; mainnet by default.
 *
 * @returns {Promise<{ run: Run; card: FakeCard; http: FakeHttp; esplora: string }>} The run, the card, the network
 * and the server's base URL.
 */
async function balanceOf(
  outputs: readonly UnspentOutput[],
  network?: BitcoinNetwork,
): Promise<{ run: Run; card: FakeCard; http: FakeHttp; esplora: string }> {
  const card = fakeCard();
  const reader = new FakeReader(fakeReaderName(), { card });
  const esplora = fakeServiceUrl();
  const http = new FakeHttp([utxoAnswer(outputs)]);
  const bitcoin = { network: network ?? 'mainnet', esplora: { [network ?? 'mainnet']: esplora } };
  const run = await runBtc(['balance'], [[reader]], ['y\r', `${fakePin()}\r`], {
    config: { config: { bitcoin } },
    http,
  });
  return { run, card, http, esplora };
}

describe('runBtcBalanceCommand', () => {
  it('sums confirmed and unconfirmed separately', async () => {
    const confirmed = [fakeUnspentOutput(), fakeUnspentOutput()];
    const unconfirmed = [fakeUnspentOutput({ confirmed: false })];
    const { run, card } = await balanceOf([...confirmed, ...unconfirmed]);
    const [address, balance] = run.stdout.split('\n');
    expect(run.exitCode).toBe(0);
    expect(address).toBe(p2wpkhAddress(card.bitcoinPublicKey, 'mainnet'));
    expect(balance).toBe(
      BTC_BALANCE_MESSAGES.balance(formatBtc(totalValue(confirmed)), formatBtc(totalValue(unconfirmed))),
    );
  });

  it('names the network and the server it asks', async () => {
    const { run, esplora } = await balanceOf([], 'signet');
    const { networkNotice, serverNotice } = BTC_TX_MESSAGES;
    expect(run.stderr).toEndWith(`${networkNotice('signet')}\n${serverNotice(new URL(esplora).host)}\n`);
  });

  it('lists outputs largest first with their outpoint', async () => {
    const outputs = faker.helpers.multiple(() => fakeUnspentOutput({ confirmed: faker.datatype.boolean() }), {
      count: 4,
    });
    const { run } = await balanceOf(outputs);
    const sorted = outputs.toSorted(byValueDescending);
    expect(run.stdout.split('\n').slice(2, -1)).toStrictEqual(
      sorted.map((output) =>
        BTC_BALANCE_MESSAGES.output(formatBtc(output.value), `${output.txid}:${output.vout}`, !output.confirmed),
      ),
    );
  });

  it('says no unspent outputs for an empty address', async () => {
    const { run, card } = await balanceOf([]);
    const address = p2wpkhAddress(card.bitcoinPublicKey, 'mainnet');
    const balance = BTC_BALANCE_MESSAGES.balance(formatBtc(0n), formatBtc(0n));
    expect(run.stdout).toBe(`${address}\n${balance}\n${BTC_BALANCE_MESSAGES.noOutputs}\n`);
  });

  it('queries the esplora URL of the configured network, after one PIN and without a signature', async () => {
    const { run, card, http, esplora } = await balanceOf([], 'signet');
    const address = p2wpkhAddress(card.bitcoinPublicKey, 'signet');
    expect(http.requests.map((request) => request.url)).toStrictEqual([`${esplora}/address/${address}/utxo`]);
    expect(run.stdout).toStartWith(`${address}\n`);
    expect(card.headers.filter((header) => header === '00200082')).toHaveLength(1);
    expect(card.headers).not.toContain('00880000');
  });

  it('refuses arguments before touching a card', async () => {
    const run = await runBtc(['balance', faker.string.alpha(8)], [[]]);
    expect(run.exitCode).toBe(1);
    expect(run.stderr).toContain(BTC_BALANCE_MESSAGES.noArguments(BTC_BALANCE_MESSAGES.usage));
    expect(run.contexts).toStrictEqual([]);
  });
});
