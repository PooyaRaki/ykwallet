import { type Hex, bytesToBigInt, bytesToHex, getAddress, hexToBytes } from 'viem';
import type { MultiSendTransaction, SafeOperation } from '../types/safe.types.ts';
import { MAX_MULTISEND_TRANSACTIONS, MULTISEND_LAYOUT, OPERATION } from './safe.constants.ts';

/** Error message for any payload that does not split exactly into packed transactions. */
const MALFORMED = 'Malformed MultiSend payload';

/** Reads a packed payload front to back, refusing any read past its end. */
class PackedReader {
  private readonly bytes: Uint8Array;
  private offset = 0;

  /**
   * @param bytes - The packed payload.
   */
  constructor(bytes: Uint8Array) {
    this.bytes = bytes;
  }

  /**
   * Whether bytes remain.
   *
   * @returns True until the payload is consumed.
   */
  hasMore(): boolean {
    return this.offset < this.bytes.length;
  }

  /**
   * Takes the next bytes.
   *
   * @param length - Number of bytes.
   * @returns The bytes.
   * @throws If fewer bytes remain.
   */
  take(length: bigint | number): Uint8Array {
    if (BigInt(length) > BigInt(this.bytes.length - this.offset)) {
      throw new Error(MALFORMED);
    }
    const start = this.offset;
    this.offset += Number(length);
    return this.bytes.subarray(start, this.offset);
  }
}

/**
 * Reads the operation byte of a packed transaction.
 *
 * @param reader - Payload reader.
 * @returns 0 (CALL) or 1 (DELEGATECALL).
 * @throws If the byte is anything else (the MultiSend contract would revert).
 */
function readOperation(reader: PackedReader): SafeOperation {
  const [operation] = reader.take(MULTISEND_LAYOUT.OPERATION_BYTES);
  if (operation !== OPERATION.CALL && operation !== OPERATION.DELEGATECALL) {
    throw new Error(MALFORMED);
  }
  return operation;
}

/**
 * Splits a MultiSend payload into its transactions. Each is packed as operation (uint8), to (20 bytes), value
 * (uint256), data length (uint256) and data. Every read is bounds-checked and the payload must be consumed exactly.
 *
 * @param payload - The `transactions` argument of `multiSend(bytes)`.
 * @returns The inner transactions, in order.
 * @throws "Malformed MultiSend payload" on an empty payload, an overrun, trailing bytes or a bad operation; also if
 * there are more than {@link MAX_MULTISEND_TRANSACTIONS} transactions.
 */
export function parseMultiSendTransactions(payload: Hex): MultiSendTransaction[] {
  const reader = new PackedReader(hexToBytes(payload));
  const transactions: MultiSendTransaction[] = [];
  while (reader.hasMore()) {
    if (transactions.length === MAX_MULTISEND_TRANSACTIONS) {
      throw new Error(`MultiSend payload has more than ${MAX_MULTISEND_TRANSACTIONS} transactions`);
    }
    const operation = readOperation(reader);
    const to = getAddress(bytesToHex(reader.take(MULTISEND_LAYOUT.TO_BYTES)));
    const value = bytesToBigInt(reader.take(MULTISEND_LAYOUT.VALUE_BYTES));
    const dataLength = bytesToBigInt(reader.take(MULTISEND_LAYOUT.DATA_LENGTH_BYTES));
    const data = bytesToHex(reader.take(dataLength));
    transactions.push({ operation, to, value, data });
  }
  if (transactions.length === 0) {
    throw new Error(MALFORMED);
  }
  return transactions;
}
