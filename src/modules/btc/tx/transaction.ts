// The Bitcoin transaction of a planned payment: built, hashed for the wallet to sign, then finished with the signatures.
import { secp256k1 } from '@noble/curves/secp256k1.js';
import { p2pkh, SigHash, Transaction } from '@scure/btc-signer';
import { p2wpkhScript } from '#src/core/crypto/bitcoin-address.ts';
import { BTC_TX_MESSAGES } from '#src/modules/btc/tx/tx.messages.ts';
import { compressPublicKey } from '#src/core/crypto/compress-public-key.ts';
import { TX_VERSION, RBF_SEQUENCE } from '#src/modules/btc/tx/tx.constants.ts';
import type { SpendPlan, SignedTransaction } from '#src/modules/btc/tx/tx.types.ts';

/**
 * Checks every signature against its input's digest and the wallet's key.
 *
 * @param {Transaction} tx - The transaction.
 * @param {SpendPlan} plan - Its plan.
 * @param {Uint8Array} publicKey - The wallet's compressed public key.
 * @param {readonly Buffer[]} signatures - One 64-byte `r‖s` signature per input.
 *
 * @throws {Error} `signatureMismatch` if a signature is missing, high-S, or does not verify.
 */
function verifySignatures(
  tx: Transaction,
  plan: SpendPlan,
  publicKey: Uint8Array,
  signatures: readonly Buffer[],
): void {
  const digests = inputDigests(tx, plan, Buffer.from(publicKey));
  const isValid =
    signatures.length === digests.length &&
    digests.every((digest, index) => {
      const signature = signatures[index];
      return signature !== undefined && secp256k1.verify(signature, digest, publicKey, { prehash: false });
    });
  if (!isValid) {
    throw new Error(BTC_TX_MESSAGES.signatureMismatch);
  }
}

/**
 * Builds the unsigned transaction of a plan: version 2, every input signalling replace-by-fee, the recipient's output,
 * then the change back to the wallet's own address.
 *
 * @param {SpendPlan} plan - The planned payment.
 * @param {Uint8Array} recipientScript - The recipient's output script.
 * @param {Buffer} publicKey - The wallet's public key (33 or 65 bytes); its P2WPKH address owns the inputs.
 *
 * @returns {Transaction} The transaction, not signed.
 */
export function buildTransaction(plan: SpendPlan, recipientScript: Uint8Array, publicKey: Buffer): Transaction {
  const tx = new Transaction({ version: TX_VERSION });
  const script = p2wpkhScript(publicKey);
  for (const input of plan.inputs) {
    const witnessUtxo = { script, amount: input.value };
    tx.addInput({ txid: input.txid, index: input.vout, witnessUtxo, sequence: RBF_SEQUENCE });
  }
  tx.addOutput({ script: recipientScript, amount: plan.recipientValue });
  if (plan.changeValue !== undefined) {
    tx.addOutput({ script, amount: plan.changeValue });
  }
  return tx;
}

/**
 * Gives the digest each input's signature covers (BIP 143, SIGHASH_ALL): what the wallet signs.
 *
 * @param {Transaction} tx - The transaction from {@link buildTransaction}.
 * @param {SpendPlan} plan - Its plan, for the value of each input.
 * @param {Buffer} publicKey - The wallet's public key.
 *
 * @returns {Buffer[]} One 32-byte digest per input, in order.
 */
export function inputDigests(tx: Transaction, plan: SpendPlan, publicKey: Buffer): Buffer[] {
  const scriptCode = p2pkh(compressPublicKey(publicKey)).script;
  return plan.inputs.map((input, index) =>
    Buffer.from(tx.preimageWitnessV0(index, scriptCode, SigHash.ALL, input.value)),
  );
}

/**
 * Finishes the transaction with the wallet's signatures: each is checked, DER-encoded with SIGHASH_ALL and put in its
 * input's witness. The result must pay exactly the planned fee and be no larger than planned.
 *
 * @param {Transaction} tx - The transaction from {@link buildTransaction}; signed in place.
 * @param {SpendPlan} plan - Its plan.
 * @param {Buffer} publicKey - The wallet's public key.
 * @param {readonly Buffer[]} signatures - One 64-byte `r‖s` signature per input, in order.
 *
 * @returns {SignedTransaction} The raw transaction, its id, its fee and its size.
 * @throws {Error} `signatureMismatch` if a signature does not verify, `feeMismatch` if the fee or size is not the
 * planned one.
 */
export function finalizeTransaction(
  tx: Transaction,
  plan: SpendPlan,
  publicKey: Buffer,
  signatures: readonly Buffer[],
): SignedTransaction {
  const compressed = compressPublicKey(publicKey);
  verifySignatures(tx, plan, compressed, signatures);
  for (const [index, signature] of signatures.entries()) {
    const der = secp256k1.Signature.fromBytes(signature, 'compact').toBytes('der');
    tx.updateInput(index, { partialSig: [[compressed, Buffer.concat([der, Buffer.from([SigHash.ALL])])]] });
    tx.finalizeIdx(index);
  }
  if (tx.fee !== plan.fee || tx.vsize > plan.vsize) {
    throw new Error(BTC_TX_MESSAGES.feeMismatch);
  }
  return { hex: tx.hex, txid: tx.id, fee: tx.fee, vsize: tx.vsize };
}
