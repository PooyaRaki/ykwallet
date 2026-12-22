// The flow of `ykwallet safe fetch`, from a safeTxHash to the transaction JSON `ykwallet safe sign` takes. It knows nothing of
// arguments or stdout.
import type { PromptContext } from '#src/core/terminal/terminal.types.ts';
import { fetchUpstreamTransaction } from '#src/modules/safe/api/upstream.ts';
import type { FetchModuleDependencies } from '#src/modules/safe/fetch/fetch.types.ts';
import type { TransactionJson, TransactionRequest } from '#src/modules/safe/api/api.types.ts';

/**
 * Fetches and checks the pending transaction from the Transaction Service, online only (see
 * `fetchUpstreamTransaction`).
 *
 * @param {TransactionRequest} args - The safeTxHash and the chain.
 * @param {FetchModuleDependencies} deps - The configuration and the network.
 * @param {PromptContext | undefined} prompts - Asks for a missing Transaction Service, and for the PIN of an encrypted
 * configuration; `undefined` without a terminal.
 *
 * @returns {Promise<TransactionJson>} The transaction JSON for `ykwallet safe sign`.
 * @throws {Error} In offline mode, if the configuration is invalid, or the transaction cannot be fetched or is refused.
 */
export async function fetchPendingTransaction(
  args: TransactionRequest,
  deps: FetchModuleDependencies,
  prompts: PromptContext | undefined,
): Promise<TransactionJson> {
  return await fetchUpstreamTransaction({ config: deps.config, http: deps.http, prompts }, args);
}
