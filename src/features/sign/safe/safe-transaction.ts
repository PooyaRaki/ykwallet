import { type Hex, hashTypedData } from 'viem';
import { toPrintable } from '#src/shared/text/printable.ts';
import { parseWith } from '#src/shared/validation/validation.ts';
import { findDuplicateKey } from '#src/shared/validation/json-keys.ts';
import { decodeCalldata } from '#src/features/sign/safe/calldata-decoder.ts';
import { safeTransactionSchema } from '#src/features/sign/safe/safe.schemas.ts';
import { findMultiSendDeployment } from '#src/features/sign/safe/multisend-deployment.ts';
import { assertDelegateCallAllowed } from '#src/features/sign/safe/delegatecall-policy.ts';
import type { SigningRequest, SafeTransaction } from '#src/features/sign/safe/safe.types.ts';
import { OPERATION, SAFE_TX_TYPES, MAX_TRANSACTION_JSON_BYTES } from '#src/features/sign/safe/safe.constants.ts';

/**
 * Refuses JSON text larger than {@link MAX_TRANSACTION_JSON_BYTES} (UTF-8 encoded) before it is parsed.
 *
 * @param {string} json - The transaction JSON text.
 *
 * @throws {Error} If the text is too large.
 */
function assertSmallEnough(json: string): void {
  if (Buffer.byteLength(json, 'utf8') > MAX_TRANSACTION_JSON_BYTES) {
    throw new Error(`Transaction JSON is larger than ${MAX_TRANSACTION_JSON_BYTES} bytes`);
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
    throw new Error('Transaction is not valid JSON', { cause: error });
  }
  const duplicate = findDuplicateKey(json);
  if (duplicate !== undefined) {
    throw new Error(`Duplicate key in transaction JSON: ${toPrintable(duplicate)}`);
  }
  return value;
}

/**
 * Computes the Safe transaction hash (EIP-712, domain `{ chainId, verifyingContract }`, Safe 1.3.0 and later).
 *
 * @param {SafeTransaction} transaction - The validated transaction.
 *
 * @returns {Hex} The 32-byte safeTxHash.
 */
export function computeSafeTxHash(transaction: SafeTransaction): Hex {
  return hashTypedData({
    domain: { chainId: transaction.chainId, verifyingContract: transaction.safeAddress },
    types: SAFE_TX_TYPES,
    primaryType: 'SafeTx',
    message: {
      to: transaction.to,
      value: transaction.value,
      data: transaction.data,
      operation: transaction.operation,
      safeTxGas: transaction.safeTxGas,
      baseGas: transaction.baseGas,
      gasPrice: transaction.gasPrice,
      gasToken: transaction.gasToken,
      refundReceiver: transaction.refundReceiver,
      nonce: transaction.nonce,
    },
  });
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
  const transaction = parseWith(safeTransactionSchema, parseJson(json), 'transaction');
  const hash = computeSafeTxHash(transaction);
  if (transaction.safeTxHash !== undefined && transaction.safeTxHash !== hash) {
    throw new Error(
      `The safeTxHash in the transaction (${transaction.safeTxHash}) does not match the hash computed from its ` +
        `fields (${hash}); refusing to sign`,
    );
  }
  const deployment =
    transaction.operation === OPERATION.DELEGATECALL ? findMultiSendDeployment(transaction.to) : undefined;
  const call = decodeCalldata(transaction.data, deployment);
  assertDelegateCallAllowed(transaction, call);
  return { transaction, hash, call };
}
