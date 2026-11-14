import { constants, type Stats } from 'node:fs';
import { type FileHandle, open, stat } from 'node:fs/promises';
import { type Hex, hashTypedData } from 'viem';
import { parseWith } from '../utils/validation.ts';
import { toPrintable } from '../utils/printable.ts';
import { decodeCalldata } from './calldata-decoder.ts';
import { findDuplicateKey } from '../utils/json-keys.ts';
import { safeTransactionSchema } from './safe.schemas.ts';
import { MAX_TRANSACTION_FILE_BYTES, SAFE_TX_TYPES } from './safe.constants.ts';
import type { SafeTransaction, SigningRequest } from '../types/safe.types.ts';

/**
 * Refuses a file larger than {@link MAX_TRANSACTION_FILE_BYTES}.
 *
 * @param size - File size in bytes.
 * @throws If the file is too large.
 */
function assertSmallEnough(size: number): void {
  if (size > MAX_TRANSACTION_FILE_BYTES) {
    throw new Error(`Transaction file is larger than ${MAX_TRANSACTION_FILE_BYTES} bytes`);
  }
}

/**
 * Refuses anything but a regular file of at most {@link MAX_TRANSACTION_FILE_BYTES}.
 *
 * @param info - File status.
 * @throws If the file is not a regular file or is too large.
 */
function assertSmallRegularFile(info: Stats): void {
  if (!info.isFile()) {
    throw new Error('Transaction file must be a regular file');
  }
  assertSmallEnough(info.size);
}

/**
 * Turns a file system error into a short message.
 *
 * @param path - File path.
 * @param error - What was thrown.
 * @returns The error to throw.
 */
function readError(path: string, error: unknown): Error {
  const { code } = error as { code?: unknown };
  return new Error(`Cannot read the transaction file "${path}" (${typeof code === 'string' ? code : 'error'})`, {
    cause: error,
  });
}

/**
 * Fills the buffer from the file until it is full or the file ends.
 *
 * @param handle - Open file.
 * @param buffer - Destination.
 * @param offset - Bytes already read.
 * @returns The number of bytes read in total.
 */
async function readInto(handle: FileHandle, buffer: Buffer, offset: number): Promise<number> {
  const { bytesRead } = await handle.read(buffer, offset, buffer.length - offset, offset);
  const length = offset + bytesRead;
  return bytesRead === 0 || length === buffer.length ? length : await readInto(handle, buffer, length);
}

/**
 * Reads at most {@link MAX_TRANSACTION_FILE_BYTES} + 1 bytes of the file: it is checked with `stat` first, then
 * opened without blocking (a FIFO swapped in cannot hang the read) and checked again on the open handle.
 *
 * @param path - File path.
 * @returns The file contents.
 * @throws If the file cannot be read, is not a regular file, or is larger than the limit.
 */
async function readSmallFile(path: string): Promise<Buffer> {
  assertSmallRegularFile(await stat(path).catch((error: unknown) => Promise.reject(readError(path, error))));
  const handle = await open(path, constants.O_RDONLY | constants.O_NONBLOCK).catch((error: unknown) =>
    Promise.reject(readError(path, error)),
  );
  try {
    assertSmallRegularFile(await handle.stat());
    const buffer = Buffer.alloc(MAX_TRANSACTION_FILE_BYTES + 1);
    const length = await readInto(handle, buffer, 0);
    assertSmallEnough(length);
    return buffer.subarray(0, length);
  } finally {
    await handle.close();
  }
}

/**
 * Decodes the file as UTF-8 and parses it as JSON, refusing any object with a duplicate key.
 *
 * @param bytes - File contents.
 * @returns The JSON value (untrusted).
 * @throws If the bytes are not UTF-8 or not JSON, or an object repeats a key.
 */
function parseJson(bytes: Buffer): unknown {
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch (error) {
    throw new Error('Transaction file is not valid UTF-8', { cause: error });
  }
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    throw new Error('Transaction file is not valid JSON', { cause: error });
  }
  const duplicate = findDuplicateKey(text);
  if (duplicate !== undefined) {
    throw new Error(`Duplicate key in transaction JSON: ${toPrintable(duplicate)}`);
  }
  return value;
}

/**
 * Computes the Safe transaction hash (EIP-712, domain `{ chainId, verifyingContract }`, Safe 1.3.0 and later).
 *
 * @param transaction - Validated transaction.
 * @returns The safeTxHash.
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
 * Loads the transaction file (flow step 2): reads at most 1 MiB of a regular file, parses the JSON (refusing duplicate
 * keys), validates it with the strict schema, computes the safeTxHash locally and decodes the calldata. If the file
 * carries a `safeTxHash`, it must match. All of this happens before any card is touched.
 *
 * @param path - Path of the transaction JSON file.
 * @returns The transaction, the hash to sign and the decoded calldata.
 * @throws If the file cannot be read or is invalid, its `safeTxHash` differs from the computed one, or a MultiSend
 * payload is malformed.
 */
export async function loadSigningRequest(path: string): Promise<SigningRequest> {
  const transaction = parseWith(safeTransactionSchema, parseJson(await readSmallFile(path)), 'transaction file');
  const hash = computeSafeTxHash(transaction);
  if (transaction.safeTxHash !== undefined && transaction.safeTxHash !== hash) {
    throw new Error(
      `The safeTxHash in the transaction file (${transaction.safeTxHash}) does not match the hash computed from its ` +
        `fields (${hash}); refusing to sign`,
    );
  }
  return { transaction, hash, call: decodeCalldata(transaction.data) };
}
