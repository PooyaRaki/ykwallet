import { parseArgs } from 'node:util';
import { errorMessage } from '#src/shared/text/error-message.ts';
import { parseWith } from '#src/shared/validation/validation.ts';
import { hash32Schema } from '#src/core/crypto/crypto.schemas.ts';
import { chainIdSchema } from '#src/core/config/config.schemas.ts';
import { FETCH_MESSAGES } from '#src/modules/safe/fetch/fetch.messages.ts';
import type { TransactionRequest } from '#src/modules/safe/api/api.types.ts';
import { fetchPendingTransaction } from '#src/modules/safe/fetch/fetch.service.ts';
import type { FetchModuleDependencies } from '#src/modules/safe/fetch/fetch.types.ts';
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
  let parsed: { values: { 'chain-id'?: string | undefined }; positionals: string[] };
  try {
    parsed = parseArgs({
      args: [...args],
      strict: true,
      allowPositionals: true,
      options: { 'chain-id': { type: 'string' } },
    });
  } catch (error) {
    throw new Error(FETCH_MESSAGES.badOption(errorMessage(error), FETCH_MESSAGES.usage), { cause: error });
  }
  const [safeTxHash, ...extra] = parsed.positionals;
  if (safeTxHash === undefined || extra.length > 0) {
    throw new Error(FETCH_MESSAGES.oneHash(FETCH_MESSAGES.usage));
  }
  const chainId = parsed.values['chain-id'];
  if (chainId === undefined) {
    throw new Error(FETCH_MESSAGES.noChainId(FETCH_MESSAGES.usage));
  }
  return {
    safeTxHash: parseWith(hash32Schema, safeTxHash, 'safeTxHash'),
    chainId: parseWith(chainIdSchema, chainId, '--chain-id'),
  };
}

/**
 * The `ykwallet fetch` command: parses the arguments, runs {@link fetchPendingTransaction}, and prints the transaction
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
