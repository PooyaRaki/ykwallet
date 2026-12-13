import { readArguments } from '#src/core/router/read-arguments.ts';
import { parseArguments } from '#src/core/router/parse-arguments.ts';
import type { TransactionRequest } from '#src/modules/safe/api/api.types.ts';
import { fetchArgumentsSchema } from '#src/modules/safe/fetch/fetch.schemas.ts';
import { fetchPendingTransaction } from '#src/modules/safe/fetch/fetch.service.ts';
import type { FetchModuleDependencies } from '#src/modules/safe/fetch/fetch.types.ts';
import { FETCH_PATH, FETCH_OPTIONS } from '#src/modules/safe/fetch/fetch.constants.ts';
import { runCommand, withPromptsIfTerminal } from '#src/core/terminal/command-runner.ts';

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
 * The `ykwallet safe fetch` command: parses the arguments, runs {@link fetchPendingTransaction}, and prints the transaction
 * JSON on one line to stdout. It needs no card. On a terminal it asks for a missing Transaction Service; without one
 * (a script) that is an error. An error is one `Error: …` line on stderr.
 *
 * @param {readonly string[]} args - The arguments after `fetch`.
 * @param {FetchModuleDependencies} deps - The terminal, the streams, the configuration and the network.
 *
 * @returns {Promise<number>} The exit code: 0 on success, 1 on any error.
 */
export async function runFetchCommand(args: readonly string[], deps: FetchModuleDependencies): Promise<number> {
  return await runCommand(deps.stderr, async () => {
    const request = parseFetchArguments(args);
    const transaction = await withPromptsIfTerminal(deps, (prompts) => fetchPendingTransaction(request, deps, prompts));
    deps.stdout.write(`${JSON.stringify(transaction)}\n`);
  });
}
