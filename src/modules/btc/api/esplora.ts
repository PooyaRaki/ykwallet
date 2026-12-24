// The Esplora API (mempool.space and others): the address's unspent outputs, fee estimates, and broadcasting.
import { parseWith } from '#src/shared/validation/validation.ts';
import { sendHttpRequest } from '#src/shared/http/http-request.ts';
import type { HttpTextResponse } from '#src/shared/http/http.types.ts';
import { BTC_API_MESSAGES } from '#src/modules/btc/api/api.messages.ts';
import { EsploraStatusError } from '#src/modules/btc/api/esplora-status-error.ts';
import type { UnspentOutput, SignedTransaction } from '#src/modules/btc/tx/tx.types.ts';
import { feeEstimatesSchema, unspentOutputsSchema } from '#src/modules/btc/api/api.schemas.ts';
import type { EsploraDependencies, TargetedFeeEstimates } from '#src/modules/btc/api/api.types.ts';
import {
  HEADER,
  BROADCAST_PATH,
  JSON_MEDIA_TYPE,
  TEXT_MEDIA_TYPE,
  FEE_ESTIMATES_PATH,
  MAX_ERROR_DETAIL_LENGTH,
} from '#src/modules/btc/api/api.constants.ts';

/**
 * Refuses an error answer, with the server's own text.
 *
 * @param {HttpTextResponse} response - The answer.
 * @param {string} url - Where it came from.
 *
 * @throws {EsploraStatusError} `refused`, naming the URL, the status and the server's text (cut short), if the status is not 2xx.
 */
function assertOk(response: HttpTextResponse, url: string): void {
  if (!response.ok) {
    const detail = response.text.trim().slice(0, MAX_ERROR_DETAIL_LENGTH);
    throw new EsploraStatusError(BTC_API_MESSAGES.refused(url, response.status, detail), { status: response.status });
  }
}

/**
 * Gets a text answer from the server.
 *
 * @param {EsploraDependencies} deps - The network and the server.
 * @param {string} path - The path after the base URL.
 * @param {string} mediaType - The media type asked for.
 * @param {string} [tooLargeMessage] - The error when the answer is over 2 MiB; one naming the URL by default.
 *
 * @returns {Promise<string>} The answer's body, untrusted.
 * @throws {Error} If the server cannot be reached or answers with an error.
 */
async function getText(
  deps: EsploraDependencies,
  path: string,
  mediaType: string,
  tooLargeMessage?: string,
): Promise<string> {
  const url = `${deps.baseUrl}${path}`;
  const headers = { [HEADER.ACCEPT]: mediaType };
  const response = await sendHttpRequest(deps.http, { url, method: 'GET', headers, tooLargeMessage });
  assertOk(response, url);
  return response.text;
}

/**
 * Gets a JSON answer from the server. The answer is untrusted: validate it before use.
 *
 * @param {EsploraDependencies} deps - The network and the server.
 * @param {string} path - The path after the base URL.
 *
 * @returns {Promise<unknown>} The parsed answer.
 * @throws {Error} If the server cannot be reached, answers with an error, or not with JSON.
 */
async function getJson(deps: EsploraDependencies, path: string): Promise<unknown> {
  const text = await getText(deps, path, JSON_MEDIA_TYPE);
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(BTC_API_MESSAGES.notJson(`${deps.baseUrl}${path}`), { cause: error });
  }
}

/**
 * Lists what an address can spend: its unspent outputs, confirmed or not.
 *
 * @param {EsploraDependencies} deps - The network and the server.
 * @param {string} address - The wallet's address.
 *
 * @returns {Promise<UnspentOutput[]>} The outputs, as the server lists them.
 * @throws {Error} If the request fails or the answer is not a list of outputs.
 */
export async function fetchUnspentOutputs(deps: EsploraDependencies, address: string): Promise<UnspentOutput[]> {
  const answer = await getJson(deps, `/address/${encodeURIComponent(address)}/utxo`);
  return parseWith(unspentOutputsSchema, answer, BTC_API_MESSAGES.utxoContext);
}

/**
 * Gets a transaction in full. The answer is untrusted: check that it has the id asked for.
 *
 * @param {EsploraDependencies} deps - The network and the server.
 * @param {string} txid - The transaction's id, 64 hex digits.
 *
 * @returns {Promise<string>} The raw transaction, as the server's hex text.
 * @throws {Error} If the request fails or the server does not know the transaction; `transactionTooLarge` if its hex is
 * over 2 MiB.
 */
export async function fetchRawTransaction(deps: EsploraDependencies, txid: string): Promise<string> {
  const hex = await getText(deps, `/tx/${txid}/hex`, TEXT_MEDIA_TYPE, BTC_API_MESSAGES.transactionTooLarge(txid));
  return hex.trim();
}

/**
 * Gets the server's fee rate estimates.
 *
 * @param {EsploraDependencies} deps - The network and the server.
 *
 * @returns {Promise<TargetedFeeEstimates>} Satoshis per vbyte by confirmation target, the 3-block target included.
 * @throws {Error} If the request fails or the answer is not such estimates.
 */
export async function fetchFeeEstimates(deps: EsploraDependencies): Promise<TargetedFeeEstimates> {
  return parseWith(feeEstimatesSchema, await getJson(deps, FEE_ESTIMATES_PATH), BTC_API_MESSAGES.feeContext);
}

/**
 * Broadcasts a signed transaction. The server must accept it under the id the wallet computed.
 *
 * @param {EsploraDependencies} deps - The network and the server.
 * @param {SignedTransaction} signed - The signed transaction.
 *
 * @returns {Promise<string>} The transaction id.
 * @throws {Error} If the request fails, the server refuses the transaction (with its reason), or answers another id.
 */
export async function broadcastTransaction(deps: EsploraDependencies, signed: SignedTransaction): Promise<string> {
  const url = `${deps.baseUrl}${BROADCAST_PATH}`;
  const headers = { [HEADER.CONTENT_TYPE]: TEXT_MEDIA_TYPE };
  const response = await sendHttpRequest(deps.http, { url, method: 'POST', headers, body: signed.hex });
  assertOk(response, url);
  const txid = response.text.trim();
  if (txid !== signed.txid) {
    throw new Error(BTC_API_MESSAGES.txidMismatch(signed.txid, txid.slice(0, MAX_ERROR_DETAIL_LENGTH)));
  }
  return txid;
}
