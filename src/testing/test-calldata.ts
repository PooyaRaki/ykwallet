import { testAbi } from '#src/testing/test-abi.constants.ts';
import { concat, type Hex, type AbiParameter, toFunctionSelector, encodeAbiParameters } from 'viem';

/**
 * Encodes a call with the test ABI, independently of the code under test.
 *
 * @param {string} functionName - A function of the test ABI.
 * @param {readonly unknown[]} args - The call arguments.
 *
 * @returns {Hex} The selector followed by the ABI-encoded arguments.
 * @throws {Error} If the test ABI has no such function.
 */
export function encodeTestCall(functionName: string, args: readonly unknown[]): Hex {
  const item = testAbi.find((candidate) => candidate.name === functionName);
  if (item === undefined) {
    throw new Error(`The test ABI has no function ${functionName}`);
  }
  const inputs: readonly AbiParameter[] = item.inputs;
  return concat([toFunctionSelector(item), encodeAbiParameters(inputs, args)]);
}
