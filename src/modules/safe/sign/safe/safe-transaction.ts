import type { Address } from 'viem';
import { toPrintable } from '#src/shared/text/printable.ts';
import { OPERATION } from '#src/modules/safe/tx/tx.constants.ts';
import { parseWith } from '#src/shared/validation/validation.ts';
import { computeSafeTxHash } from '#src/modules/safe/tx/tx-hash.ts';
import { SAFE_TX_MESSAGES } from '#src/modules/safe/tx/tx.messages.ts';
import { findDuplicateKey } from '#src/shared/validation/json-keys.ts';
import type { SafeTransaction } from '#src/modules/safe/tx/tx.types.ts';
import { safeTransactionSchema } from '#src/modules/safe/tx/tx.schemas.ts';
import { SAFE_MESSAGES } from '#src/modules/safe/sign/safe/safe.messages.ts';
import { decodeCalldata } from '#src/modules/safe/sign/safe/calldata-decoder.ts';
import type { DecodedCall, SigningRequest, MultiSendDeployment } from '#src/modules/safe/sign/safe/safe.types.ts';
import { MULTISEND_DEPLOYMENTS, MAX_TRANSACTION_JSON_BYTES } from '#src/modules/safe/sign/safe/safe.constants.ts';

/**
 * Refuses JSON text larger than {@link MAX_TRANSACTION_JSON_BYTES} (UTF-8 encoded) before it is parsed.
 *
 * @param {string} json - The transaction JSON text.
 *
 * @throws {Error} If the text is too large.
 */
function assertSmallEnough(json: string): void {
  if (Buffer.byteLength(json, 'utf8') > MAX_TRANSACTION_JSON_BYTES) {
    throw new Error(SAFE_MESSAGES.jsonTooLarge);
  }
}

/**
 * Parses the text as JSON, refusing any object with a duplicate key.
 *
 * @param {string} json - The transaction JSON text.
 *
 * @returns {unknown} The parsed value, not yet validated.
 * @throws {Error} If the text is too large or not JSON, or an object repeats a key.
 */
function parseJson(json: string): unknown {
  assertSmallEnough(json);
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch (error) {
    throw new Error(SAFE_MESSAGES.invalidJson, { cause: error });
  }
  const duplicate = findDuplicateKey(json);
  if (duplicate !== undefined) {
    throw new Error(SAFE_MESSAGES.duplicateKey(toPrintable(duplicate)));
  }
  return value;
}

/**
 * Looks an address up among the published Safe MultiSend and MultiSendCallOnly deployments.
 *
 * @param {Address} address - The address, in any letter case.
 *
 * @returns {MultiSendDeployment | undefined} The deployment, or `undefined` when the address is not one.
 */
function findMultiSendDeployment(address: Address): MultiSendDeployment | undefined {
  return MULTISEND_DEPLOYMENTS.get(address.toLowerCase());
}

// A DELEGATECALL runs the target's code as the Safe, with the Safe's storage and funds: whatever the calldata looks like,
// the target decides what happens, so decoding the calldata says nothing. `ykwallet safe sign` therefore lets a Safe
// DELEGATECALL only the published MultiSend contracts, with a batch of plain calls it can show one by one.

/**
 * Refuses a transaction whose DELEGATECALL could run code this tool cannot show: a DELEGATECALL to anything but a
 * published MultiSend, a DELEGATECALL to one whose calldata is not a canonical `multiSend` batch, and any DELEGATECALL
 * inside the batch.
 *
 * @param {SafeTransaction} transaction - The validated transaction.
 * @param {DecodedCall} call - Its decoded calldata (a `multiSend` batch only for a verified MultiSend DELEGATECALL).
 *
 * @throws {Error} If the transaction breaks the policy; the message names the target, never asks to override.
 */
function assertDelegateCallAllowed(transaction: SafeTransaction, call: DecodedCall): void {
  if (transaction.operation !== OPERATION.DELEGATECALL) {
    return;
  }
  if (findMultiSendDeployment(transaction.to) === undefined) {
    throw new Error(SAFE_MESSAGES.delegateCallTarget(transaction.to));
  }
  if (call.kind !== 'multiSend') {
    throw new Error(SAFE_MESSAGES.delegateCallData(transaction.to));
  }
  for (const [index, { transaction: inner }] of call.transactions.entries()) {
    if (inner.operation === OPERATION.DELEGATECALL) {
      throw new Error(SAFE_MESSAGES.innerDelegateCall(index + 1, inner.to));
    }
  }
}

/**
 * Parses the transaction JSON given on the command line: refuses more than 1 MiB, parses the JSON
 * (refusing duplicate keys), validates it with the strict schema, computes the safeTxHash locally and decodes the
 * calldata. If the JSON carries a `safeTxHash`, it must match. A DELEGATECALL must go to a published MultiSend with a
 * batch of plain calls (see {@link assertDelegateCallAllowed}). All of this happens before any card is touched.
 *
 * @param {string} json - The transaction JSON given on the command line.
 *
 * @returns {SigningRequest} The transaction, its computed hash and the decoded calldata.
 * @throws {Error} If the JSON is too large or invalid, its `safeTxHash` differs from the computed one, a MultiSend payload
 * is malformed, or the DELEGATECALL policy refuses it.
 */
export function parseSigningRequest(json: string): SigningRequest {
  const transaction = parseWith(safeTransactionSchema, parseJson(json), SAFE_TX_MESSAGES.transactionContext);
  const hash = computeSafeTxHash(transaction);
  if (transaction.safeTxHash !== undefined && transaction.safeTxHash !== hash) {
    throw new Error(SAFE_MESSAGES.hashMismatch(transaction.safeTxHash, hash));
  }
  const deployment =
    transaction.operation === OPERATION.DELEGATECALL ? findMultiSendDeployment(transaction.to) : undefined;
  const call = decodeCalldata(transaction.data, deployment);
  assertDelegateCallAllowed(transaction, call);
  return { transaction, hash, call };
}
