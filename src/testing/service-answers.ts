// Answers of the Safe services, as the fake network gives them.
import { faker } from '@faker-js/faker';
import type { SafeTxFixture } from '#src/testing/testing.types.ts';
import type { FakeHttpAnswer } from '#src/testing/fake-services.types.ts';
import { serviceTransactionAnswer } from '#src/testing/safe-tx-fixture.ts';

/**
 * The answers of a Transaction Service that knows the transaction and its Safe.
 *
 * @param {SafeTxFixture} fixture - The Safe, token, transfer and nonce of the transaction.
 * @param {Record<string, unknown>} [overrides] - Fields of the transaction to replace or add.
 * @param {unknown} [version] - The Safe's version, as the service reports it (default `1.4.1`).
 *
 * @returns {FakeHttpAnswer[]} The transaction's answer, then the Safe's.
 */
export function transactionAnswers(
  fixture: SafeTxFixture,
  overrides: Record<string, unknown> = {},
  version: unknown = '1.4.1',
): FakeHttpAnswer[] {
  return [
    { status: 200, body: JSON.stringify(serviceTransactionAnswer(fixture, overrides)) },
    { status: 200, body: JSON.stringify({ address: fixture.safeAddress, version, threshold: 1 }) },
  ];
}

/**
 * The Queue Service's answer to a signature it added.
 *
 * @param {string} owner - The owner the signature is from.
 * @param {string} safeTxHash - The transaction.
 * @param {string} signature - The signature.
 *
 * @returns {FakeHttpAnswer} A 201 with the new confirmation.
 */
export function signatureAdded(owner: string, safeTxHash: string, signature: string): FakeHttpAnswer {
  const created = faker.date.recent().toISOString();
  const confirmation = { owner, signature, signatureType: 'EOA', created, modified: created, safeTxHash };
  return { status: 201, body: JSON.stringify([confirmation]) };
}

/**
 * The answer of a Transaction Service that knows the transaction and who signed it.
 *
 * @param {SafeTxFixture} fixture - The Safe, token, transfer and nonce of the transaction.
 * @param {readonly object[]} confirmations - The signatures it holds, each with its `owner` and `signature`.
 *
 * @returns {FakeHttpAnswer} The transaction's answer.
 */
export function signedAnswer(fixture: SafeTxFixture, confirmations: readonly object[]): FakeHttpAnswer {
  return { status: 200, body: JSON.stringify(serviceTransactionAnswer(fixture, { confirmations })) };
}
