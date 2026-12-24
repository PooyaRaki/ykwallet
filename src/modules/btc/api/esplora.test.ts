import { faker } from '@faker-js/faker';
import { FakeHttp } from '#src/testing/fake-http.ts';
import { expect, describe, test as it } from 'vitest';
import { fakeServiceUrl } from '#src/testing/faker.ts';
import { BTC_API_MESSAGES } from '#src/modules/btc/api/api.messages.ts';
import { MAX_RESPONSE_BYTES } from '#src/shared/http/http.constants.ts';
import type { SignedTransaction } from '#src/modules/btc/tx/tx.types.ts';
import type { FakeHttpAnswer } from '#src/testing/fake-services.types.ts';
import { fakeTxid, fakeP2wpkhAddress } from '#src/testing/faker-bitcoin.ts';
import { EsploraStatusError } from '#src/modules/btc/api/esplora-status-error.ts';
import {
  fetchFeeEstimates,
  fetchRawTransaction,
  fetchUnspentOutputs,
  broadcastTransaction,
} from '#src/modules/btc/api/esplora.ts';

/**
 * An Esplora server that answers requests in order.
 *
 * @param {readonly FakeHttpAnswer[]} answers - One answer per request.
 *
 * @returns {{ http: FakeHttp; baseUrl: string }} The fake network and the server's base URL.
 */
function esplora(...answers: readonly FakeHttpAnswer[]): { http: FakeHttp; baseUrl: string } {
  return { http: new FakeHttp(answers), baseUrl: fakeServiceUrl() };
}

/**
 * A signed transaction as the wallet builds it.
 *
 * @returns {SignedTransaction} Random hex, txid, fee and size.
 */
function fakeSigned(): SignedTransaction {
  return {
    hex: faker.string.hexadecimal({ length: 400, casing: 'lower', prefix: '' }),
    txid: fakeTxid(),
    fee: faker.number.bigInt({ min: 110n, max: 10_000n }),
    vsize: faker.number.int({ min: 110, max: 400 }),
  };
}

describe('fetchUnspentOutputs', () => {
  it('maps utxos with confirmation status', async () => {
    const address = fakeP2wpkhAddress('mainnet');
    const utxos = [
      { txid: fakeTxid(), vout: 0, value: faker.number.int({ min: 1, max: 1e9 }), status: { confirmed: true } },
      { txid: fakeTxid(), vout: 3, value: faker.number.int({ min: 1, max: 1e9 }), status: { confirmed: false } },
    ];
    const { http, baseUrl } = esplora({ status: 200, body: JSON.stringify(utxos) });
    expect(await fetchUnspentOutputs({ http: http.fetch, baseUrl }, address)).toStrictEqual(
      utxos.map((utxo) => ({
        txid: utxo.txid,
        vout: utxo.vout,
        value: BigInt(utxo.value),
        confirmed: utxo.status.confirmed,
      })),
    );
    expect(http.requests[0]).toMatchObject({ url: `${baseUrl}/address/${address}/utxo`, init: { method: 'GET' } });
  });

  it.each([-1, 0.5, Number.MAX_SAFE_INTEGER + 2])('refuses a utxo with the value %d', async (value) => {
    const body = JSON.stringify([{ txid: fakeTxid(), vout: 0, value, status: { confirmed: true } }]);
    const { http, baseUrl } = esplora({ status: 200, body });
    await expect(fetchUnspentOutputs({ http: http.fetch, baseUrl }, fakeP2wpkhAddress('mainnet'))).rejects.toThrow(
      BTC_API_MESSAGES.utxoContext,
    );
  });

  it('refuses a utxo whose txid is not 64 hex digits', async () => {
    const body = JSON.stringify([{ txid: faker.lorem.word(), vout: 0, value: 1, status: { confirmed: true } }]);
    const { http, baseUrl } = esplora({ status: 200, body });
    await expect(fetchUnspentOutputs({ http: http.fetch, baseUrl }, fakeP2wpkhAddress('mainnet'))).rejects.toThrow(
      BTC_API_MESSAGES.utxoContext,
    );
  });

  it('refuses a list that names one output twice', async () => {
    const utxo = {
      txid: fakeTxid(),
      vout: 0,
      value: faker.number.int({ min: 1, max: 1e9 }),
      status: { confirmed: true },
    };
    const { http, baseUrl } = esplora({ status: 200, body: JSON.stringify([utxo, { ...utxo, value: 1 }]) });
    await expect(fetchUnspentOutputs({ http: http.fetch, baseUrl }, fakeP2wpkhAddress('mainnet'))).rejects.toThrow(
      BTC_API_MESSAGES.duplicateOutput,
    );
  });

  it('accepts two outputs of one transaction', async () => {
    const utxo = { txid: fakeTxid(), value: faker.number.int({ min: 1, max: 1e9 }), status: { confirmed: true } };
    const [first, second] = [
      { ...utxo, vout: 0 },
      { ...utxo, vout: 1 },
    ];
    const { http, baseUrl } = esplora({ status: 200, body: JSON.stringify([first, second]) });
    expect(await fetchUnspentOutputs({ http: http.fetch, baseUrl }, fakeP2wpkhAddress('mainnet'))).toHaveLength(2);
  });

  it('shows the status and reason of an error answer', async () => {
    const reason = faker.lorem.sentence();
    const { http, baseUrl } = esplora({ status: 400, body: reason });
    const address = fakeP2wpkhAddress('mainnet');
    await expect(fetchUnspentOutputs({ http: http.fetch, baseUrl }, address)).rejects.toThrow(
      BTC_API_MESSAGES.refused(`${baseUrl}/address/${address}/utxo`, 400, reason),
    );
  });

  it('refuses an answer that is not JSON', async () => {
    const { http, baseUrl } = esplora({ status: 200, body: `<${faker.lorem.word()}>` });
    const address = fakeP2wpkhAddress('mainnet');
    await expect(fetchUnspentOutputs({ http: http.fetch, baseUrl }, address)).rejects.toThrow(
      BTC_API_MESSAGES.notJson(`${baseUrl}/address/${address}/utxo`),
    );
  });
});

describe('fetchRawTransaction', () => {
  it('says a transaction over the size limit is not supported', async () => {
    const txid = fakeTxid();
    const { http, baseUrl } = esplora({ status: 200, body: 'a'.repeat(MAX_RESPONSE_BYTES + 1) });
    await expect(fetchRawTransaction({ http: http.fetch, baseUrl }, txid)).rejects.toThrow(
      new Error(BTC_API_MESSAGES.transactionTooLarge(txid)),
    );
  });
});

describe('fetchFeeEstimates', () => {
  it('reads the estimates by target', async () => {
    const estimates = { 1: faker.number.float({ min: 1, max: 100 }), 3: faker.number.float({ min: 1, max: 50 }) };
    const { http, baseUrl } = esplora({ status: 200, body: JSON.stringify(estimates) });
    expect(await fetchFeeEstimates({ http: http.fetch, baseUrl })).toStrictEqual({ 1: estimates[1], 3: estimates[3] });
    expect(http.requests[0]?.url).toBe(`${baseUrl}/fee-estimates`);
  });

  it('refuses fee estimates without the 3-block target', async () => {
    const { http, baseUrl } = esplora({ status: 200, body: JSON.stringify({ 1: 5, 6: 2 }) });
    await expect(fetchFeeEstimates({ http: http.fetch, baseUrl })).rejects.toThrow(BTC_API_MESSAGES.missingTarget);
  });

  it.each([0, -1, 'fast'])('refuses an estimate of %j', async (rate) => {
    const { http, baseUrl } = esplora({ status: 200, body: JSON.stringify({ 3: rate }) });
    await expect(fetchFeeEstimates({ http: http.fetch, baseUrl })).rejects.toThrow(BTC_API_MESSAGES.feeContext);
  });
});

describe('broadcastTransaction', () => {
  it('posts the hex as text and returns the txid', async () => {
    const signed = fakeSigned();
    const { http, baseUrl } = esplora({ status: 200, body: signed.txid });
    expect(await broadcastTransaction({ http: http.fetch, baseUrl }, signed)).toBe(signed.txid);
    expect(http.requests[0]).toMatchObject({
      url: `${baseUrl}/tx`,
      init: { method: 'POST', body: signed.hex, headers: { 'content-type': 'text/plain' } },
    });
  });

  it('refuses a broadcast answering another txid', async () => {
    const signed = fakeSigned();
    const theirs = fakeTxid();
    const { http, baseUrl } = esplora({ status: 200, body: theirs });
    await expect(broadcastTransaction({ http: http.fetch, baseUrl }, signed)).rejects.toThrow(
      BTC_API_MESSAGES.txidMismatch(signed.txid, theirs),
    );
  });

  it("shows the server's reason on 400, cut to 300 characters", async () => {
    const reason = faker.string.alpha(301);
    const { http, baseUrl } = esplora({ status: 400, body: reason });
    await expect(broadcastTransaction({ http: http.fetch, baseUrl }, fakeSigned())).rejects.toThrow(
      new EsploraStatusError(BTC_API_MESSAGES.refused(`${baseUrl}/tx`, 400, reason.slice(0, 300)), { status: 400 }),
    );
  });
});
