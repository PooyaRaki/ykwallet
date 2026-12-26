import type { CardAccess } from '#src/core/guard/guard.types.ts';
import { readArguments } from '#src/core/router/read-arguments.ts';
import { parseArguments } from '#src/core/router/parse-arguments.ts';
import type { TransactionRequest } from '#src/modules/safe/api/api.types.ts';
import { fetchArgumentsSchema } from '#src/modules/safe/fetch/fetch.schemas.ts';
import { fetchPendingTransaction } from '#src/modules/safe/fetch/fetch.service.ts';
import type { FetchModuleDependencies } from '#src/modules/safe/fetch/fetch.types.ts';
import { FETCH_PATH, FETCH_OPTIONS } from '#src/modules/safe/fetch/fetch.constants.ts';

/**
 * Parses and validates the command-line arguments: exactly one safeTxHash and `--chain-id`.
 *
 * @param {readonly string[]} args - Arguments after `fetch`.
 *
 * @returns {TransactionRequest} The lower-case hash and the chain id.
 * @throws {Error} If the arguments are malformed (the message includes the usage line).
 */
export function parseFetchArguments(args: readonly string[]): TransactionRequest {
  return parseArguments(fetchArgumentsSchema, readArguments(args, FETCH_OPTIONS, FETCH_PATH));
}

/**
 * The `ykwallet safe fetch` command: runs {@link fetchPendingTransaction} and prints the transaction JSON on one line to
 * stdout. A missing Transaction Service is asked for. Its guard has checked the arguments, and reports any error.
 *
 * @param {readonly string[]} args - The arguments after `fetch`.
 * @param {CardAccess} access - The unlocked YubiKey and the terminal, from the PIN guard.
 * @param {FetchModuleDependencies} deps - Stdout, the configuration and the network.
 *
 * @throws {Error} If the transaction cannot be fetched or is refused.
 */
export async function runFetchCommand(
  args: readonly string[],
  access: CardAccess,
  deps: FetchModuleDependencies,
): Promise<void> {
  const transaction = await fetchPendingTransaction(parseFetchArguments(args), access, deps);
  deps.stdout.write(`${JSON.stringify(transaction)}\n`);
}
