import { parseArgs } from 'node:util';
import { errorMessage } from '#src/shared/text/error-message.ts';
import { parseWith } from '#src/shared/validation/validation.ts';
import { hash32Schema } from '#src/core/crypto/crypto.schemas.ts';
import { chainIdSchema } from '#src/core/config/config.schemas.ts';
import { SIGN_MESSAGES } from '#src/modules/safe/sign/sign.messages.ts';
import { addressSchema } from '#src/shared/validation/validation.schemas.ts';
import { runCommand, withRawTerminal } from '#src/core/terminal/command-runner.ts';
import { offerPush, signTransaction } from '#src/modules/safe/sign/sign.service.ts';
import type { CliArguments, TransactionSource, SignModuleDependencies } from '#src/modules/safe/sign/sign.types.ts';

/**
 * Runs `node:util` `parseArgs` in strict mode, so unknown options and options without a value are refused.
 *
 * @param {readonly string[]} args - Arguments after the script name.
 *
 * @returns {{ values: object; positionals: string[] }} The recognised option values and the positional arguments.
 * @throws {Error} With the usage line appended, on any malformed option.
 */
function parseOptions(args: readonly string[]): {
  values: {
    signer?: string | undefined;
    'chain-id'?: string | undefined;
    'i-accept-old-firmware'?: boolean | undefined;
  };
  positionals: string[];
} {
  try {
    return parseArgs({
      args: [...args],
      strict: true,
      allowPositionals: true,
      options: {
        signer: { type: 'string' },
        'chain-id': { type: 'string' },
        'i-accept-old-firmware': { type: 'boolean' },
      },
    });
  } catch (error) {
    throw new Error(SIGN_MESSAGES.badOption(errorMessage(error), SIGN_MESSAGES.usage), { cause: error });
  }
}

/**
 * Tells where the transaction comes from: a safeTxHash (which needs `--chain-id`) is fetched from the Transaction
 * Service; anything else is the transaction JSON, which carries its own chain; without either, the user is asked.
 *
 * @param {string | undefined} transaction - The positional argument, if given.
 * @param {string | undefined} chainId - The `--chain-id` value, if given.
 *
 * @returns {TransactionSource} The JSON, the hash and chain to fetch, or nothing yet.
 * @throws {Error} If a hash comes without `--chain-id`, JSON or nothing comes with it, or the chain id is malformed.
 */
function transactionSource(transaction: string | undefined, chainId: string | undefined): TransactionSource {
  const hash = hash32Schema.safeParse(transaction);
  if (hash.success) {
    if (chainId === undefined) {
      throw new Error(SIGN_MESSAGES.noChainId(SIGN_MESSAGES.usage));
    }
    return {
      kind: 'service',
      request: { safeTxHash: hash.data, chainId: parseWith(chainIdSchema, chainId, '--chain-id') },
    };
  }
  if (chainId !== undefined) {
    throw new Error(SIGN_MESSAGES.chainIdWithJson(SIGN_MESSAGES.usage));
  }
  return transaction === undefined ? { kind: 'ask' } : { kind: 'json', json: transaction };
}

/**
 * Parses and validates the command-line arguments: at most one transaction JSON or safeTxHash (with `--chain-id`), plus
 * the optional `--signer` address and `--i-accept-old-firmware` flag.
 *
 * @param {readonly string[]} args - Arguments after the script name (`process.argv.slice(2)`).
 *
 * @returns {CliArguments} Where the transaction comes from, the optional checksummed signer, and the override flag.
 * @throws {Error} If the arguments are malformed (the message includes the usage line).
 */
export function parseCliArguments(args: readonly string[]): CliArguments {
  const { values, positionals } = parseOptions(args);
  const [transaction, ...extra] = positionals;
  if (transaction === '' || extra.length > 0) {
    throw new Error(SIGN_MESSAGES.oneTransaction(SIGN_MESSAGES.usage));
  }
  return {
    source: transactionSource(transaction, values['chain-id']),
    signer: values.signer === undefined ? undefined : parseWith(addressSchema, values.signer, '--signer'),
    acceptOldFirmware: values['i-accept-old-firmware'] === true,
  };
}

/**
 * The `ykwallet sign` command: parses the arguments, runs {@link signTransaction} with the terminal in raw mode, prints
 * the signature to stdout, then runs {@link offerPush}. The signature is printed before the push is offered, so it is
 * never lost to a failed push. Prompts, progress and errors go to stderr; an error is one `Error: …` line.
 *
 * @param {readonly string[]} args - The arguments after `sign`.
 * @param {SignModuleDependencies} deps - The streams, signals, the YubiKey module, the configuration and the network.
 *
 * @returns {Promise<number>} The exit code: 0 on success, 1 on any error or refusal, 130 if the user cancelled.
 */
export async function runSignCommand(args: readonly string[], deps: SignModuleDependencies): Promise<number> {
  return await runCommand(deps.stderr, async () => {
    const parsed = parseCliArguments(args);
    await withRawTerminal(deps, async (phase) => {
      const signed = await signTransaction(parsed, phase, deps);
      deps.stdout.write(`${signed.signature}\n`);
      await offerPush(signed, { terminal: phase.terminal, stderr: deps.stderr }, deps);
    });
  });
}
