// Proves an output the Esplora server lists, from the transaction that made it.
import { sha256x2 } from '@scure/btc-signer/utils.js';
import { RawTx, RawOldTx } from '@scure/btc-signer/script.js';
import { BTC_TX_MESSAGES } from '#src/modules/btc/tx/tx.messages.ts';
import type { UnspentOutput, FundingTransaction } from '#src/modules/btc/tx/tx.types.ts';

/**
 * Decodes a raw transaction and computes its id, which covers every output but not the witnesses.
 *
 * @param {string} rawTransaction - The transaction, as hex.
 *
 * @returns {FundingTransaction} Its id and outputs.
 * @throws {Error} If it is not a Bitcoin transaction.
 */
function decodeFunding(rawTransaction: string): FundingTransaction {
  const { version, inputs, outputs, lockTime } = RawTx.decode(Buffer.from(rawTransaction, 'hex'));
  const hash = sha256x2(RawOldTx.encode({ version, inputs, outputs, lockTime }));
  return { txid: Buffer.from(hash).reverse().toString('hex'), outputs };
}

/**
 * Tells whether a raw transaction made an output, with the listed value, for the given script.
 *
 * @param {string} rawTransaction - The transaction, as hex.
 * @param {UnspentOutput} output - The output as listed.
 * @param {Uint8Array} script - The script it must pay.
 *
 * @returns {boolean} `true` when the id, the value and the script all match.
 * @throws {Error} If the text is not a Bitcoin transaction.
 */
function isFundedBy(rawTransaction: string, output: UnspentOutput, script: Uint8Array): boolean {
  const { txid, outputs } = decodeFunding(rawTransaction);
  const made = outputs[output.vout];
  return (
    txid === output.txid &&
    made !== undefined &&
    made.amount === output.value &&
    Buffer.from(made.script).equals(script)
  );
}

/**
 * Checks an output against the transaction that made it. The output's id is the hash of that
 * transaction, so a match proves the value, which the server's list alone does not.
 *
 * @param {string} rawTransaction - The transaction the server gives for the output's id, as hex.
 * @param {UnspentOutput} output - The output as the server lists it.
 * @param {Uint8Array} script - The wallet's own output script, which the output must pay.
 *
 * @throws {Error} `outputMismatch` if the transaction does not decode, or its id, value or script differs.
 */
export function assertFundingOutput(rawTransaction: string, output: UnspentOutput, script: Uint8Array): void {
  const message = BTC_TX_MESSAGES.outputMismatch(`${output.txid}:${output.vout}`);
  let isFunded: boolean;
  try {
    isFunded = isFundedBy(rawTransaction, output, script);
  } catch (error) {
    throw new Error(message, { cause: error });
  }
  if (!isFunded) {
    throw new Error(message);
  }
}
