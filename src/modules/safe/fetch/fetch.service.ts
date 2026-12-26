// The flow of `ykwallet safe fetch`, from a safeTxHash to the transaction JSON `ykwallet safe sign` takes. It knows nothing of
// arguments or stdout.
import type { CardAccess } from '#src/core/guard/guard.types.ts';
import { fetchUpstreamTransaction } from '#src/modules/safe/api/upstream.ts';
import type { FetchModuleDependencies } from '#src/modules/safe/fetch/fetch.types.ts';
import type { TransactionJson, TransactionRequest } from '#src/modules/safe/api/api.types.ts';

/**
 * Fetches and checks the pending transaction from the Transaction Service (see `fetchUpstreamTransaction`).
 *
 * @param {TransactionRequest} args - The safeTxHash and the chain.
 * @param {CardAccess} access - The unlocked YubiKey and the terminal, to ask for a missing Transaction Service.
 * @param {FetchModuleDependencies} deps - The configuration and the network.
 *
 * @returns {Promise<TransactionJson>} The transaction JSON for `ykwallet safe sign`.
 * @throws {Error} If the configuration is invalid, or the transaction cannot be fetched or is refused.
 */
export async function fetchPendingTransaction(
  args: TransactionRequest,
  access: CardAccess,
  deps: FetchModuleDependencies,
): Promise<TransactionJson> {
  return await fetchUpstreamTransaction({ config: deps.config, http: deps.http, access }, args);
}
