import { fakeAddress } from '#src/testing/faker.ts';
import { testAbi } from '#src/testing/testing.constants.ts';
import type { SigningRequest } from '#src/modules/sign/safe/safe.types.ts';
import { MULTISEND_DEPLOYMENTS } from '#src/modules/sign/safe/safe.constants.ts';
import { parseSigningRequest } from '#src/modules/sign/safe/safe-transaction.ts';
import { describeTransaction } from '#src/modules/sign/safe/transaction-display.ts';
import type { TransactionJson, PackableTransaction } from '#src/testing/testing.types.ts';
import { NONCE, SAFE_ADDRESS, TOKEN_ADDRESS, TRANSFER_DATA } from '#src/testing/safe-tx-fixture.constants.ts';
import {
  concat,
  type Hex,
  zeroAddress,
  type Address,
  type AbiParameter,
  encodeFunctionData,
  toFunctionSelector,
  encodeAbiParameters,
} from 'viem';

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

/**
 * Packs MultiSend transactions (operation uint8, to, value uint256, data length uint256, data).
 *
 * @param {readonly PackableTransaction[]} transactions - The inner transactions, in order.
 *
 * @returns {Hex} The packed `transactions` argument of `multiSend(bytes)`.
 */
export function packMultiSend(transactions: readonly PackableTransaction[]): Hex {
  const parts = transactions.map((transaction) => {
    const data = transaction.data.slice(2);
    return [
      transaction.operation.toString(16).padStart(2, '0'),
      transaction.to.slice(2).toLowerCase(),
      transaction.value.toString(16).padStart(64, '0'),
      (data.length / 2).toString(16).padStart(64, '0'),
      data,
    ].join('');
  });
  return `0x${parts.join('')}`;
}

/**
 * Wraps a packed payload in `multiSend(bytes)` calldata.
 *
 * @param {Hex} payload - A packed MultiSend payload.
 *
 * @returns {Hex} The ABI-encoded call.
 */
export function multiSendData(payload: Hex): Hex {
  return encodeFunctionData({ abi: testAbi, functionName: 'multiSend', args: [payload] });
}

/**
 * A valid transaction: an ERC-20 transfer on Ethereum mainnet.
 *
 * @param {TransactionJson} [overrides] - Fields to replace or add.
 *
 * @returns {TransactionJson} The transaction as it would appear in the JSON argument.
 */
export function transactionJson(overrides: TransactionJson = {}): TransactionJson {
  return {
    safeAddress: SAFE_ADDRESS,
    chainId: 1,
    safeVersion: '1.4.1',
    to: TOKEN_ADDRESS,
    value: '0',
    data: TRANSFER_DATA,
    operation: 0,
    safeTxGas: '0',
    baseGas: '0',
    gasPrice: '0',
    gasToken: zeroAddress,
    refundReceiver: zeroAddress,
    nonce: NONCE,
    ...overrides,
  };
}

/**
 * Builds a signing request from fixture overrides, through the parser `yksafe sign` uses (and so its DELEGATECALL
 * policy).
 *
 * @param {Record<string, unknown>} [overrides] - Fields to replace or add.
 *
 * @returns {SigningRequest} The transaction, its hash and the decoded calldata, as `yksafe sign` parses them.
 */
export function request(overrides: Record<string, unknown> = {}): SigningRequest {
  return parseSigningRequest(JSON.stringify(transactionJson(overrides)));
}

/**
 * Lists the warnings for a transaction (they do not depend on the signer).
 *
 * @param {Record<string, unknown>} [overrides] - Fields to replace or add.
 *
 * @returns {readonly string[]} The warnings.
 */
export function warningsFor(overrides: Record<string, unknown> = {}): readonly string[] {
  return describeTransaction(request(overrides), fakeAddress()).warnings;
}

/**
 * Gives the label of a published MultiSend deployment.
 *
 * @param {Address} address - The deployment's address, in any case.
 *
 * @returns {string} Its label, or an empty string when it is not a published deployment.
 */
export function deploymentLabel(address: Address): string {
  return MULTISEND_DEPLOYMENTS.get(address.toLowerCase())?.label ?? '';
}
