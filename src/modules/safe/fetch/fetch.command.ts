import type { Wallet } from '#src/core/wallet/wallet.types.ts';
import { readArguments } from '#src/core/router/read-arguments.ts';
import { parseArguments } from '#src/core/router/parse-arguments.ts';
import type { TransactionRequest } from '#src/modules/safe/api/api.types.ts';
import { fetchArgumentsSchema } from '#src/modules/safe/fetch/fetch.schemas.ts';
import { fetchPendingTransaction } from '#src/modules/safe/fetch/fetch.service.ts';
import type { FetchModuleDependencies } from '#src/modules/safe/fetch/fetch.types.ts';
import { FETCH_PATH, FETCH_OPTIONS } from '#src/modules/safe/fetch/fetch.constants.ts';

/**
 * Parses and validates the command-line arguments: exactly one safeTxHash, and an optional `--chain-id`.
 *
 * @param {readonly string[]} args - Arguments after `fetch`.
 *
 * @returns {TransactionRequest} The lower-case hash, and the chain id if given.
 * @throws {Error} If the arguments are malformed (the message includes the usage line).
 */
export function parseFetchArguments(args: readonly string[]): TransactionRequest {
  return parseArguments(fetchArgumentsSchema, readArguments(args, FETCH_OPTIONS, FETCH_PATH));
}

/**
 * The `ykwallet safe fetch` command: runs {@link fetchPendingTransaction} and prints the transaction JSON on one line to
 * stdout. A missing service is asked for.
 *
 * @param {readonly string[]} args - The arguments after `fetch`.
 * @param {Wallet} wallet - The wallet the command works with.
 * @param {FetchModuleDependencies} deps - Stdout and the network.
 *
 * @throws {Error} If the transaction cannot be fetched or is refused.
 */
export async function runFetchCommand(
  args: readonly string[],
  wallet: Wallet,
  deps: FetchModuleDependencies,
): Promise<void> {
  const transaction = await fetchPendingTransaction(parseFetchArguments(args), wallet, deps);
  deps.stdout.write(`${JSON.stringify(transaction)}\n`);
}
