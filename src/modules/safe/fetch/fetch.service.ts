// The flow of `ykwallet safe fetch`, from a safeTxHash to the transaction JSON `ykwallet safe sign` takes. It knows nothing of
// arguments or stdout.
import type { Wallet } from '#src/core/wallet/wallet.types.ts';
import { fetchUpstreamTransaction } from '#src/modules/safe/api/upstream.ts';
import type { FetchModuleDependencies } from '#src/modules/safe/fetch/fetch.types.ts';
import type { TransactionJson, TransactionRequest } from '#src/modules/safe/api/api.types.ts';

/**
 * Fetches and checks the pending transaction from the Queue Service (see `fetchUpstreamTransaction`).
 *
 * @param {TransactionRequest} args - The safeTxHash, and the chain it must be on, if given.
 * @param {Wallet} wallet - The wallet, whose terminal asks for a missing service.
 * @param {FetchModuleDependencies} deps - The network.
 *
 * @returns {Promise<TransactionJson>} The transaction JSON for `ykwallet safe sign`.
 * @throws {Error} If the settings are invalid, or the transaction cannot be fetched or is refused.
 */
export async function fetchPendingTransaction(
  args: TransactionRequest,
  wallet: Wallet,
  deps: FetchModuleDependencies,
): Promise<TransactionJson> {
  const { json } = await fetchUpstreamTransaction({ http: deps.http, wallet }, args);
  return json;
}
