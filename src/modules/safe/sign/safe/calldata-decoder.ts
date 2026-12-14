import { lowerCaseHex } from '#src/shared/encoding/hex.ts';
import { OPERATION } from '#src/modules/safe/tx/tx.constants.ts';
import type { SafeOperation } from '#src/modules/safe/tx/tx.types.ts';
import { PackedReader } from '#src/modules/safe/sign/safe/packed-reader.ts';
import { SAFE_MESSAGES } from '#src/modules/safe/sign/safe/safe.messages.ts';
import type {
  KnownCall,
  DecodedCall,
  DecodedArgument,
  MultiSendDeployment,
  MultiSendTransaction,
} from '#src/modules/safe/sign/safe/safe.types.ts';
import {
  SELECTOR_BYTES,
  KNOWN_SELECTORS,
  MULTISEND_LAYOUT,
  KNOWN_FUNCTIONS_ABI,
  MAX_MULTISEND_TRANSACTIONS,
} from '#src/modules/safe/sign/safe/safe.constants.ts';
import {
  size,
  slice,
  concat,
  type Hex,
  bytesToHex,
  getAddress,
  hexToBytes,
  bytesToBigInt,
  type AbiParameter,
  decodeFunctionData,
  encodeAbiParameters,
} from 'viem';

/**
 * Reads one packed transaction of a MultiSend payload.
 *
 * @param {PackedReader} reader - The payload reader, positioned at a transaction's operation byte.
 *
 * @returns {MultiSendTransaction} The transaction; the reader is moved past it.
 * @throws {Error} "Malformed MultiSend payload" on an overrun or a bad operation.
 */
function readMultiSendTransaction(reader: PackedReader): MultiSendTransaction {
  const operation = readOperation(reader);
  const to = getAddress(bytesToHex(reader.take(MULTISEND_LAYOUT.TO_BYTES)));
  const value = bytesToBigInt(reader.take(MULTISEND_LAYOUT.VALUE_BYTES));
  const dataLength = bytesToBigInt(reader.take(MULTISEND_LAYOUT.DATA_LENGTH_BYTES));
  return { operation, to, value, data: bytesToHex(reader.take(dataLength)) };
}

/**
 * Expands a `multiSend(bytes)` call into its inner transactions, when the Safe DELEGATECALLs a verified MultiSend.
 *
 * @param {Hex} payload - The `transactions` argument of the call.
 * @param {Hex} selector - The call's function selector, for an unknown result.
 * @param {MultiSendDeployment} [deployment] - The published MultiSend the Safe DELEGATECALLs; `undefined` otherwise.
 *
 * @returns {DecodedCall} The batch with each inner call decoded, or unknown when the batch does not run as the Safe.
 * @throws {Error} If the payload is malformed or has too many transactions.
 */
function decodeMultiSend(payload: Hex, selector: Hex, deployment?: MultiSendDeployment): DecodedCall {
  if (deployment === undefined) {
    return { kind: 'unknown', selector, reason: SAFE_MESSAGES.multiSendNotRun };
  }
  const transactions = parseMultiSendTransactions(payload);
  return {
    kind: 'multiSend',
    deployment,
    transactions: transactions.map((transaction) => ({ transaction, call: decodeCalldata(transaction.data) })),
  };
}

/**
 * Decodes calldata that holds at least a selector: a known function with its arguments, or unknown.
 *
 * @param {Hex} calldata - The calldata, in lower case.
 * @param {Hex} selector - Its first four bytes.
 * @param {MultiSendDeployment} [deployment] - The published MultiSend the Safe DELEGATECALLs; `undefined` otherwise.
 *
 * @returns {DecodedCall} What the calldata does, for display.
 * @throws {Error} If the `multiSend` payload of a verified deployment is malformed or has too many transactions.
 */
function decodeSelected(calldata: Hex, selector: Hex, deployment?: MultiSendDeployment): DecodedCall {
  if (!KNOWN_SELECTORS.has(selector)) {
    return { kind: 'unknown', selector, reason: SAFE_MESSAGES.unknownSelector };
  }
  const call = decodeCanonical(calldata);
  if (call === undefined) {
    return { kind: 'unknown', selector, reason: SAFE_MESSAGES.nonCanonicalArguments };
  }
  if (call.functionName !== 'multiSend') {
    return { kind: 'function', name: call.functionName, args: nameArguments(call) };
  }
  return decodeMultiSend(call.args[0], selector, deployment);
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
    throw new Error(SAFE_MESSAGES.malformedMultiSend);
  }
  return operation;
}

/**
 * Looks up the ABI parameters of a known function.
 *
 * @param {string} functionName - Name of a function in `KNOWN_FUNCTIONS_ABI`.
 *
 * @returns {readonly AbiParameter[]} Its inputs, or an empty list for an unknown name.
 */
function inputsOf(functionName: string): readonly AbiParameter[] {
  return KNOWN_FUNCTIONS_ABI.find((item) => item.name === functionName)?.inputs ?? [];
}

/**
 * Decodes calldata against the known functions, accepting it only if re-encoding the decoded arguments gives back
 * exactly the same bytes. Truncated data, trailing bytes, dirty padding or unusual offsets are therefore never shown
 * as a known call: what is displayed is exactly what the bytes encode.
 *
 * @param {Hex} data - Lower-cased calldata whose selector is known.
 *
 * @returns {KnownCall | undefined} The call, or undefined if the arguments are not the canonical encoding.
 */
function decodeCanonical(data: Hex): KnownCall | undefined {
  try {
    const call = decodeFunctionData({ abi: KNOWN_FUNCTIONS_ABI, data });
    const reencoded = concat([
      slice(data, 0, SELECTOR_BYTES),
      encodeAbiParameters(inputsOf(call.functionName), call.args),
    ]);
    return reencoded === data ? call : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Pairs decoded values with the parameter names of the function.
 *
 * @param {KnownCall} call - The decoded call.
 *
 * @returns {DecodedArgument[]} Each argument with its name, or `#index` when the ABI has none.
 */
function nameArguments(call: KnownCall): DecodedArgument[] {
  const inputs = inputsOf(call.functionName);
  return call.args.map((value, index) => ({ name: inputs[index]?.name ?? `#${index}`, value }));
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
    transactions.push(readMultiSendTransaction(reader));
  }
  if (transactions.length === 0) {
    throw new Error(SAFE_MESSAGES.malformedMultiSend);
  }
  return transactions;
}

/**
 * Decodes calldata for display: known ERC-20 and Safe functions with their arguments, and anything else as unknown.
 * `multiSend(bytes)` is expanded into its inner transactions (one level) only for a verified MultiSend deployment the
 * Safe DELEGATECALLs: anywhere else the batch does not run as the Safe, so listing it would mislead, and it is unknown.
 * That includes a `multiSend` inside the batch, which can only be a CALL ({@link assertDelegateCallAllowed} refuses an
 * inner DELEGATECALL).
 *
 * @param {Hex} data - The transaction calldata.
 * @param {MultiSendDeployment} [deployment] - The published MultiSend the Safe DELEGATECALLs; `undefined` otherwise.
 *
 * @returns {DecodedCall} What the calldata does, for display.
 * @throws {Error} If the `multiSend` payload of a verified deployment is malformed or has too many transactions.
 */
export function decodeCalldata(data: Hex, deployment?: MultiSendDeployment): DecodedCall {
  const calldata = lowerCaseHex(data);
  if (size(calldata) === 0) {
    return { kind: 'none' };
  }
  if (size(calldata) < SELECTOR_BYTES) {
    return { kind: 'unknown', selector: undefined, reason: SAFE_MESSAGES.calldataTooShort };
  }
  return decodeSelected(calldata, slice(calldata, 0, SELECTOR_BYTES), deployment);
}
