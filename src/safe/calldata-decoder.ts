import { type Address, type Hex, decodeFunctionData, encodeFunctionData, size, slice, toFunctionSelector } from 'viem';
import { parseMultiSendTransactions } from './multisend.ts';
import { KNOWN_FUNCTIONS_ABI, SELECTOR_BYTES } from './safe.constants.ts';
import type { DecodedArgument, DecodedCall } from '../types/safe.types.ts';

/** Selectors of the functions this tool decodes. */
const KNOWN_SELECTORS: ReadonlySet<Hex> = new Set(KNOWN_FUNCTIONS_ABI.map((item) => toFunctionSelector(item)));

/** A known function call, decoded. */
interface KnownCall {
  readonly functionName: string;
  readonly args: readonly unknown[];
}

/**
 * Decodes calldata against the known functions, accepting it only if re-encoding the decoded arguments gives back
 * exactly the same bytes. Truncated data, trailing bytes, dirty padding or unusual offsets are therefore never shown
 * as a known call: what is displayed is exactly what the bytes encode.
 *
 * @param data - Lower-case calldata with a known selector.
 * @returns The call, or undefined if the arguments are not the canonical encoding.
 */
function decodeCanonical(data: Hex): KnownCall | undefined {
  try {
    const { functionName, args } = decodeFunctionData({ abi: KNOWN_FUNCTIONS_ABI, data });
    const reencoded = encodeFunctionData({ abi: KNOWN_FUNCTIONS_ABI, functionName, args } as never);
    return reencoded === data ? { functionName, args } : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Pairs decoded values with the parameter names of the function.
 *
 * @param call - Decoded call.
 * @returns The named arguments.
 */
function nameArguments(call: KnownCall): DecodedArgument[] {
  const inputs = KNOWN_FUNCTIONS_ABI.find((item) => item.name === call.functionName)?.inputs ?? [];
  return inputs.map((input, index) => ({ name: input.name, value: call.args[index] as Address | bigint }));
}

/**
 * Decodes calldata for display: known ERC-20 and Safe functions with their arguments, `multiSend(bytes)` with each
 * inner transaction decoded one level (a nested `multiSend` is not decoded), and anything else as unknown.
 *
 * @param data - Calldata.
 * @param nested - True when decoding a transaction inside a MultiSend.
 * @returns The decoded call.
 * @throws If a canonical `multiSend` payload is malformed or has too many transactions.
 */
export function decodeCalldata(data: Hex, nested = false): DecodedCall {
  const calldata = data.toLowerCase() as Hex;
  if (size(calldata) === 0) {
    return { kind: 'none' };
  }
  if (size(calldata) < SELECTOR_BYTES) {
    return { kind: 'unknown', selector: undefined, reason: 'calldata is shorter than a function selector' };
  }
  const selector = slice(calldata, 0, SELECTOR_BYTES);
  if (!KNOWN_SELECTORS.has(selector)) {
    return { kind: 'unknown', selector, reason: 'unknown function selector' };
  }
  const call = decodeCanonical(calldata);
  if (call === undefined) {
    return { kind: 'unknown', selector, reason: 'arguments are not a canonical ABI encoding for this selector' };
  }
  if (call.functionName !== 'multiSend') {
    return { kind: 'function', name: call.functionName, args: nameArguments(call) };
  }
  if (nested) {
    return { kind: 'nestedMultiSend' };
  }
  const transactions = parseMultiSendTransactions(call.args[0] as Hex);
  return {
    kind: 'multiSend',
    transactions: transactions.map((transaction) => ({ transaction, call: decodeCalldata(transaction.data, true) })),
  };
}
