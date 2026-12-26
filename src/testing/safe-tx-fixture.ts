import { faker } from '@faker-js/faker';
import { fakeAddress } from '#src/testing/faker.ts';
import { testAbi } from '#src/testing/testing.constants.ts';
import type { SigningRequest } from '#src/modules/safe/sign/safe/safe.types.ts';
import { MULTISEND_DEPLOYMENTS } from '#src/modules/safe/sign/safe/safe.constants.ts';
import { parseSigningRequest } from '#src/modules/safe/sign/safe/safe-transaction.ts';
import { describeTransaction } from '#src/modules/safe/sign/safe/transaction-display.ts';
import type { SafeTxFixture, TransactionJson, PackableTransaction } from '#src/testing/testing.types.ts';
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
 * @param {SafeTxFixture} fixture - The Safe, token, transfer and nonce to use.
 * @param {TransactionJson} [overrides] - Fields to replace or add.
 *
 * @returns {TransactionJson} The transaction as it would appear in the JSON argument.
 */
export function transactionJson(fixture: SafeTxFixture, overrides: TransactionJson = {}): TransactionJson {
  return {
    safeAddress: fixture.safeAddress,
    chainId: 1,
    safeVersion: '1.4.1',
    to: fixture.tokenAddress,
    value: '0',
    data: fixture.transferData,
    operation: 0,
    safeTxGas: '0',
    baseGas: '0',
    gasPrice: '0',
    gasToken: zeroAddress,
    refundReceiver: zeroAddress,
    nonce: fixture.nonce,
    ...overrides,
  };
}

/**
 * Builds a signing request from fixture overrides, through the parser `ykwallet safe sign` uses (and so its DELEGATECALL
 * policy).
 *
 * @param {SafeTxFixture} fixture - The Safe, token, transfer and nonce to use.
 * @param {Record<string, unknown>} [overrides] - Fields to replace or add.
 *
 * @returns {SigningRequest} The transaction, its hash and the decoded calldata, as `ykwallet safe sign` parses them.
 */
export function request(fixture: SafeTxFixture, overrides: Record<string, unknown> = {}): SigningRequest {
  return parseSigningRequest(JSON.stringify(transactionJson(fixture, overrides)));
}

/**
 * Lists the warnings for a transaction (they do not depend on the signer).
 *
 * @param {SafeTxFixture} fixture - The Safe, token, transfer and nonce to use.
 * @param {Record<string, unknown>} [overrides] - Fields to replace or add.
 *
 * @returns {readonly string[]} The warnings.
 */
export function warningsFor(fixture: SafeTxFixture, overrides: Record<string, unknown> = {}): readonly string[] {
  return describeTransaction(request(fixture, overrides), fakeAddress()).warnings;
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

/**
 * The Transaction Service's answer for a fixture's transaction (v2 multisig transaction), with fields this tool
 * ignores.
 *
 * @param {SafeTxFixture} fixture - The Safe, token, transfer and nonce to use.
 * @param {Record<string, unknown>} [overrides] - Fields to replace or add.
 *
 * @returns {Record<string, unknown>} The answer, as JSON values.
 */
export function serviceTransactionAnswer(
  fixture: SafeTxFixture,
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    safe: fixture.safeAddress,
    to: fixture.tokenAddress,
    value: '0',
    data: fixture.transferData,
    operation: 0,
    gasToken: null,
    safeTxGas: '0',
    baseGas: '0',
    gasPrice: '0',
    refundReceiver: null,
    nonce: fixture.nonce,
    isExecuted: false,
    confirmationsRequired: faker.number.int({ min: 1, max: 9 }),
    confirmations: [],
    proposer: fakeAddress(),
    ...overrides,
  };
}

/**
 * The Queue Service's answer for a fixture's pending transaction, with fields this tool ignores.
 *
 * @param {SafeTxFixture} fixture - The Safe, token, transfer and nonce to use.
 * @param {number} chainId - The chain the transaction is on.
 * @param {Record<string, unknown>} [overrides] - Fields to replace or add.
 *
 * @returns {Record<string, unknown>} The answer, as JSON values.
 */
export function queuedTransactionAnswer(
  fixture: SafeTxFixture,
  chainId: number,
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  const { isExecuted: _isExecuted, confirmationsRequired: _required, ...shared } = serviceTransactionAnswer(fixture);
  return { ...shared, chainId: String(chainId), proposedVia: 'OWNER', failed: null, txHash: null, ...overrides };
}
