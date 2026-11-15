import { lowerCaseHex } from '#src/shared/encoding/hex.ts';
import { parseMultiSendTransactions } from '#src/features/sign/safe/multisend.ts';
import type { KnownCall, DecodedCall, DecodedArgument } from '#src/features/sign/safe/safe.types.ts';
import { SELECTOR_BYTES, KNOWN_SELECTORS, KNOWN_FUNCTIONS_ABI } from '#src/features/sign/safe/safe.constants.ts';
import { size, slice, concat, type Hex, type AbiParameter, decodeFunctionData, encodeAbiParameters } from 'viem';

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
 * Decodes calldata for display: known ERC-20 and Safe functions with their arguments, `multiSend(bytes)` with each
 * inner transaction decoded one level (a nested `multiSend` is not decoded), and anything else as unknown.
 *
 * @param {Hex} data - The transaction calldata.
 * @param {boolean} [nested] - `true` when decoding a MultiSend inner transaction, so another `multiSend` is not
 * expanded.
 *
 * @returns {DecodedCall} What the calldata does, for display.
 * @throws {Error} If a canonical `multiSend` payload is malformed or has too many transactions.
 */
export function decodeCalldata(data: Hex, nested?: boolean): DecodedCall {
  const calldata = lowerCaseHex(data);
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
  const [payload] = call.args;
  const transactions = parseMultiSendTransactions(payload);
  return {
    kind: 'multiSend',
    transactions: transactions.map((transaction) => ({ transaction, call: decodeCalldata(transaction.data, true) })),
  };
}
