import { PackedReader } from '#src/features/sign/safe/packed-reader.ts';
import { SAFE_MESSAGES } from '#src/features/sign/safe/safe.messages.ts';
import { type Hex, bytesToHex, getAddress, hexToBytes, bytesToBigInt } from 'viem';
import type { SafeOperation, MultiSendTransaction } from '#src/features/sign/safe/safe.types.ts';
import { OPERATION, MULTISEND_LAYOUT, MAX_MULTISEND_TRANSACTIONS } from '#src/features/sign/safe/safe.constants.ts';

/**
 * Reads the operation byte of a packed transaction.
 *
 * @param {PackedReader} reader - The payload reader, positioned at an operation byte.
 *
 * @returns {SafeOperation} CALL (0) or DELEGATECALL (1).
 * @throws {Error} If the byte is anything else (the MultiSend contract would revert).
 */
function readOperation(reader: PackedReader): SafeOperation {
  const [operation] = reader.take(MULTISEND_LAYOUT.OPERATION_BYTES);
  if (operation !== OPERATION.CALL && operation !== OPERATION.DELEGATECALL) {
    throw new Error(SAFE_MESSAGES.malformedMultiSend);
  }
  return operation;
}

/**
 * Splits a MultiSend payload into its transactions. Each is packed as operation (uint8), to (20 bytes), value
 * (uint256), data length (uint256) and data. Every read is bounds-checked and the payload must be consumed exactly.
 *
 * @param {Hex} payload - The `transactions` argument of `multiSend(bytes)`.
 *
 * @returns {MultiSendTransaction[]} The inner transactions, in order.
 * @throws {Error} "Malformed MultiSend payload" on an empty payload, an overrun, trailing bytes or a bad operation; also if
 * there are more than {@link MAX_MULTISEND_TRANSACTIONS} transactions.
 */
export function parseMultiSendTransactions(payload: Hex): MultiSendTransaction[] {
  const reader = new PackedReader(hexToBytes(payload));
  const transactions: MultiSendTransaction[] = [];
  while (reader.hasMore()) {
    if (transactions.length === MAX_MULTISEND_TRANSACTIONS) {
      throw new Error(SAFE_MESSAGES.tooManyTransactions);
    }
    const operation = readOperation(reader);
    const to = getAddress(bytesToHex(reader.take(MULTISEND_LAYOUT.TO_BYTES)));
    const value = bytesToBigInt(reader.take(MULTISEND_LAYOUT.VALUE_BYTES));
    const dataLength = bytesToBigInt(reader.take(MULTISEND_LAYOUT.DATA_LENGTH_BYTES));
    const data = bytesToHex(reader.take(dataLength));
    transactions.push({ operation, to, value, data });
  }
  if (transactions.length === 0) {
    throw new Error(SAFE_MESSAGES.malformedMultiSend);
  }
  return transactions;
}
