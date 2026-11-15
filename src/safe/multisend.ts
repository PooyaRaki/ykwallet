import { type Hex, bytesToHex, getAddress, hexToBytes, bytesToBigInt } from 'viem';
import type { SafeOperation, MultiSendTransaction } from '#src/types/safe.types.ts';
import { MALFORMED, OPERATION, MULTISEND_LAYOUT, MAX_MULTISEND_TRANSACTIONS } from '#src/safe/safe.constants.ts';

/** Reads a packed payload front to back, refusing any read past its end. */
class PackedReader {
  private readonly bytes: Uint8Array;
  private offset = 0;

  /**
   * Starts reading at the first byte.
   *
   * @param {Uint8Array} bytes - The packed payload.
   */
  constructor(bytes: Uint8Array) {
    this.bytes = bytes;
  }

  /**
   * Tells whether bytes remain.
   *
   * @returns {boolean} `true` until the payload is consumed.
   */
  hasMore(): boolean {
    return this.offset < this.bytes.length;
  }

  /**
   * Takes the next bytes.
   *
   * @param {bigint | number} length - Number of bytes to take.
   *
   * @returns {Uint8Array} A view of the bytes taken.
   * @throws {Error} If fewer bytes remain.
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
 * @param {PackedReader} reader - The payload reader, positioned at an operation byte.
 *
 * @returns {SafeOperation} CALL (0) or DELEGATECALL (1).
 * @throws {Error} If the byte is anything else (the MultiSend contract would revert).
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
