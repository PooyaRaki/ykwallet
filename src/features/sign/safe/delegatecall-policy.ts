// A DELEGATECALL runs the target's code as the Safe, with the Safe's storage and funds: whatever the calldata looks like,
// the target decides what happens, so decoding the calldata says nothing. `yarn sign` therefore lets a Safe
// DELEGATECALL only the published MultiSend contracts, with a batch of plain calls it can show one by one.
import { OPERATION } from '#src/features/sign/safe/safe.constants.ts';
import type { DecodedCall, SafeTransaction } from '#src/features/sign/safe/safe.types.ts';
import { findMultiSendDeployment } from '#src/features/sign/safe/multisend-deployment.ts';

/**
 * Refuses a transaction whose DELEGATECALL could run code this tool cannot show: a DELEGATECALL to anything but a
 * published MultiSend, a DELEGATECALL to one whose calldata is not a canonical `multiSend` batch, and any DELEGATECALL
 * inside the batch.
 *
 * @param {SafeTransaction} transaction - The validated transaction.
 * @param {DecodedCall} call - Its decoded calldata (a `multiSend` batch only for a verified MultiSend DELEGATECALL).
 *
 * @throws {Error} If the transaction breaks the policy; the message names the target, never asks to override.
 */
export function assertDelegateCallAllowed(transaction: SafeTransaction, call: DecodedCall): void {
  if (transaction.operation !== OPERATION.DELEGATECALL) {
    return;
  }
  if (findMultiSendDeployment(transaction.to) === undefined) {
    throw new Error(
      `DELEGATECALL to ${transaction.to} refused: only the canonical Safe MultiSend and MultiSendCallOnly contracts ` +
        "may be DELEGATECALLed, because the target's code runs as the Safe and can take it over",
    );
  }
  if (call.kind !== 'multiSend') {
    throw new Error(`DELEGATECALL to ${transaction.to} refused: its calldata is not a canonical multiSend call`);
  }
  for (const [index, { transaction: inner }] of call.transactions.entries()) {
    if (inner.operation === OPERATION.DELEGATECALL) {
      throw new Error(
        `MultiSend #${index + 1} is a DELEGATECALL to ${inner.to}; refused, because its code would run as the Safe`,
      );
    }
  }
}
