// How `ykwallet safe sign` gets a transaction when none is given on the command line: fetched by its hash, or built here.
import { writeLine } from '#src/core/terminal/painter.ts';
import { parseWith } from '#src/shared/validation/validation.ts';
import { hash32Schema } from '#src/core/crypto/crypto.schemas.ts';
import { readVisibleLine } from '#src/core/terminal/tty-input.ts';
import { chainIdSchema } from '#src/core/config/config.schemas.ts';
import type { ConfigModule } from '#src/core/config/config.types.ts';
import { loadOnlineConfig } from '#src/modules/safe/api/upstream.ts';
import type { TransactionSource } from '#src/modules/safe/sign/sign.types.ts';
import { editForm, askFieldByField } from '#src/core/terminal/form-prompt.ts';
import { BUILD_METHOD } from '#src/modules/safe/sign/builder/builder.constants.ts';
import { BUILDER_MESSAGES } from '#src/modules/safe/sign/builder/builder.messages.ts';
import type { TerminalIo, SessionGuard, PromptContext } from '#src/core/terminal/terminal.types.ts';
import { transactionFields, pendingTransactionFields } from '#src/modules/safe/sign/builder/transaction-fields.ts';

/**
 * Turns the builder's values into the transaction JSON, with the chain id and the operation as numbers.
 *
 * @param {Record<string, string>} values - Each field's value, keyed as in the transaction JSON.
 *
 * @returns {TransactionSource} The transaction JSON, still to be validated as any other.
 */
function jsonSource(values: Record<string, string>): TransactionSource {
  const { chainId, operation } = values;
  const json = JSON.stringify({ ...values, chainId: Number(chainId), operation: Number(operation) });
  return { kind: 'json', json };
}

/**
 * Lists the ways to give a transaction and asks for one.
 *
 * @param {TerminalIo} io - The terminal and stderr.
 *
 * @returns {Promise<string>} The answer typed: one of the `BUILD_METHOD` values, or a prefix of one.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
async function askMethod(io: TerminalIo): Promise<string> {
  const { methods } = BUILDER_MESSAGES;
  writeLine(io.stderr, BUILDER_MESSAGES.methodTitle, 'heading');
  for (const [index, method] of methods.entries()) {
    writeLine(io.stderr, `  ${index + 1}. ${method}`, 'value');
  }
  return await readVisibleLine(io.terminal, io.stderr, {
    prompt: BUILDER_MESSAGES.methodPrompt(methods.length),
    label: BUILDER_MESSAGES.methodLabel,
    validAnswers: Object.values(BUILD_METHOD),
  });
}

/**
 * Asks for the safeTxHash and chain of a pending transaction to fetch.
 *
 * @param {TerminalIo} io - The terminal and stderr.
 * @param {ConfigModule<PromptContext>} config - The configuration: a fetch is refused in offline mode before the hash
 * is asked for.
 * @param {SessionGuard} guard - The phase's session guard, for the card that unlocks an encrypted configuration.
 *
 * @returns {Promise<TransactionSource>} The hash to fetch, and its chain.
 * @throws {Error} In offline mode, or if a value is invalid.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
async function askPendingTransaction(
  io: TerminalIo,
  config: ConfigModule<PromptContext>,
  guard: SessionGuard,
): Promise<TransactionSource> {
  await loadOnlineConfig(config, { io, guard });
  const { safeTxHash, chainId } = await askFieldByField(pendingTransactionFields(), io);
  const request = {
    safeTxHash: parseWith(hash32Schema, safeTxHash, 'safeTxHash'),
    chainId: parseWith(chainIdSchema, chainId, 'chainId'),
  };
  return { kind: 'service', request };
}

/**
 * Asks how to give the transaction, then gets it that way: the safeTxHash and chain to fetch, or the fields of a
 * transaction built here (one by one, or in a form).
 *
 * @param {TerminalIo} io - The terminal and stderr.
 * @param {ConfigModule<PromptContext>} config - The configuration: a fetch is refused in offline mode before the hash
 * is asked for.
 * @param {SessionGuard} guard - The phase's session guard, for the card that unlocks an encrypted configuration.
 *
 * @returns {Promise<TransactionSource>} The hash to fetch, or the transaction JSON.
 * @throws {Error} If no choice is made, or the fetch is chosen in offline mode.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function askTransactionSource(
  io: TerminalIo,
  config: ConfigModule<PromptContext>,
  guard: SessionGuard,
): Promise<TransactionSource> {
  const answer = await askMethod(io);
  if (answer === BUILD_METHOD.FETCH) {
    return await askPendingTransaction(io, config, guard);
  }
  if (answer === BUILD_METHOD.FIELDS) {
    return jsonSource(await askFieldByField(transactionFields(), io));
  }
  if (answer === BUILD_METHOD.FORM) {
    const request = { title: BUILDER_MESSAGES.formTitle, done: BUILDER_MESSAGES.formDone };
    return jsonSource(await editForm(transactionFields(), request, io));
  }
  throw new Error(BUILDER_MESSAGES.noMethod);
}
