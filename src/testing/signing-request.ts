import type { Address } from 'viem';
import { fakeAddress } from '#src/testing/faker.ts';
import { transactionJson } from '#src/testing/safe-tx-fixture.ts';
import type { SigningRequest } from '#src/features/sign/safe/safe.types.ts';
import { parseSigningRequest } from '#src/features/sign/safe/safe-transaction.ts';
import { describeTransaction } from '#src/features/sign/safe/transaction-display.ts';
import { MULTISEND_DEPLOYMENTS } from '#src/features/sign/safe/multisend-deployments.constants.ts';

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
