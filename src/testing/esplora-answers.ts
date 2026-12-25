// Answers of a fake Esplora server, as the real one words them.
import { Transaction } from '@scure/btc-signer';
import type { HttpRequestInit } from '#src/shared/http/http.types.ts';
import type { FundedOutput } from '#src/testing/btc-send-run.types.ts';
import type { FakeHttpAnswer } from '#src/testing/fake-services.types.ts';
import type { FeeEstimates, UnspentOutput } from '#src/modules/btc/tx/tx.types.ts';

/**
 * The answer listing an address's unspent outputs.
 *
 * @param {readonly UnspentOutput[]} outputs - The outputs.
 *
 * @returns {FakeHttpAnswer} HTTP 200 with the outputs as Esplora lists them.
 */
export function utxoAnswer(outputs: readonly UnspentOutput[]): FakeHttpAnswer {
  const body = outputs.map((output) => ({
    txid: output.txid,
    vout: output.vout,
    value: Number(output.value),
    status: { confirmed: output.confirmed },
  }));
  return { status: 200, body: JSON.stringify(body) };
}

/**
 * The answer giving fee estimates.
 *
 * @param {FeeEstimates} estimates - Sat/vB by target.
 *
 * @returns {FakeHttpAnswer} HTTP 200 with the estimates.
 */
export function feeAnswer(estimates: FeeEstimates): FakeHttpAnswer {
  return { status: 200, body: JSON.stringify(estimates) };
}

/**
 * The answers giving the transactions behind the outputs, one for each transaction, whichever is asked for first.
 *
 * @param {readonly FundedOutput[]} funded - The outputs and their transactions.
 *
 * @returns {FakeHttpAnswer[]} HTTP 200 with the raw transaction the request's URL names; 404 for any other.
 */
export function fundingAnswers(funded: readonly FundedOutput[]): FakeHttpAnswer[] {
  const ids = new Set(funded.map(({ output }) => output.txid));
  return Array.from(ids, () => ({
    respond: (_init: HttpRequestInit, url: string): { status: number; body: string } => {
      const named = funded.find(({ output }) => url.endsWith(`/tx/${output.txid}/hex`));
      return named === undefined ? { status: 404, body: '' } : { status: 200, body: named.rawTransaction };
    },
  }));
}

/**
 * The answer to a broadcast that accepts the transaction: the id of the raw transaction posted.
 *
 * @returns {FakeHttpAnswer} HTTP 200 with the txid of the request's body.
 */
export function acceptedBroadcast(): FakeHttpAnswer {
  return {
    respond: (init: HttpRequestInit): { status: number; body: string } => ({
      status: 200,
      body: Transaction.fromRaw(Buffer.from(init.body ?? '', 'hex')).id,
    }),
  };
}
