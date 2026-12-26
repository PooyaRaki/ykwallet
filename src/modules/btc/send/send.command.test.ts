import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { runSend } from '#src/testing/btc-send-run.ts';
import { secp256k1 } from '@noble/curves/secp256k1.js';
import { formatBtc } from '#src/modules/btc/tx/amount.ts';
import type { FakeCard } from '#src/testing/testing.types.ts';
import { p2pkh, SigHash, Transaction } from '@scure/btc-signer';
import { GUARD_MESSAGES } from '#src/core/guard/guard.messages.ts';
import type { UnspentOutput } from '#src/modules/btc/tx/tx.types.ts';
import { BTC_TX_MESSAGES } from '#src/modules/btc/tx/tx.messages.ts';
import { outputScriptFor } from '#src/modules/btc/tx/destination.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import { BTC_SEND_MESSAGES } from '#src/modules/btc/send/send.messages.ts';
import { CONFIG_KEY_COMMANDS, BITCOIN_SIGN_COMMANDS } from '#src/core/apdu/apdu.constants.ts';
import { fakeSats, fakeFeeRate, fakeP2wpkhAddress, fakeUnspentOutput } from '#src/testing/faker-bitcoin.ts';

/** Virtual size of a payment with one P2WPKH input, a P2WPKH recipient and change: ceil(10.5 + 68 + 2 × 31). */
const ONE_INPUT_WITH_CHANGE = 141;

/**
 * Decodes the transaction a run broadcast.
 *
 * @param {string | undefined} body - The POST body: the raw transaction as hex.
 *
 * @returns {Transaction} The transaction.
 */
function broadcastOf(body: string | undefined): Transaction {
  return Transaction.fromRaw(Buffer.from(body ?? '', 'hex'));
}

/**
 * Checks one input's witness: a DER signature with SIGHASH_ALL over its BIP 143 digest, by the card's Bitcoin key.
 *
 * @param {Transaction} tx - The broadcast transaction.
 * @param {number} index - The input.
 * @param {bigint} value - The value of the output it spends.
 * @param {FakeCard} card - The card that signed.
 *
 * @returns {boolean} `true` when the witness verifies.
 */
function isWitnessValid(tx: Transaction, index: number, value: bigint, card: FakeCard): boolean {
  const [signature = new Uint8Array(), publicKey = new Uint8Array()] = tx.getInput(index).finalScriptWitness ?? [];
  const digest = tx.preimageWitnessV0(index, p2pkh(card.bitcoinPublicKey).script, SigHash.ALL, value);
  const compact = secp256k1.Signature.fromBytes(signature.subarray(0, -1), 'der').toBytes('compact');
  return (
    signature.at(-1) === SigHash.ALL &&
    card.bitcoinPublicKey.equals(publicKey) &&
    secp256k1.verify(compact, digest, card.bitcoinPublicKey, { prehash: false })
  );
}

/**
 * A large confirmed output, so one covers any small payment.
 *
 * @returns {UnspentOutput} 0.01 to 0.1 BTC.
 */
function largeOutput(): UnspentOutput {
  return fakeUnspentOutput({ value: fakeSats(1_000_000n, 10_000_000n) });
}

describe('runBtcSendCommand', () => {
  it('checks two outputs of one transaction with one request, and says so', async () => {
    const { run, http, broadcast } = await runSend([fakeP2wpkhAddress('mainnet'), 'max'], {
      outputs: [fakeUnspentOutput({ vout: 0 }), fakeUnspentOutput({ vout: 1 })],
      oneTransaction: true,
      estimates: { 3: fakeFeeRate() },
    });
    const { inputsLength } = broadcastOf(broadcast);
    expect({ exitCode: run.exitCode, inputsLength }).toStrictEqual({ exitCode: 0, inputsLength: 2 });
    expect(http.requests.filter(({ url }) => url.endsWith('/hex'))).toHaveLength(1);
    expect(run.stderr).toContain(BTC_SEND_MESSAGES.checkingOutputs(2));
  });

  it('sends and prints the txid', async () => {
    const output = largeOutput();
    const destination = fakeP2wpkhAddress('mainnet');
    const amount = fakeSats(10_000n, 100_000n);
    const options = { outputs: [output], estimates: { 3: fakeFeeRate() } };
    const { run, card, outputs, broadcast } = await runSend([destination, formatBtc(amount)], options);
    const tx = broadcastOf(broadcast);
    expect({ exitCode: run.exitCode, stdout: run.stdout, inputs: tx.inputsLength }).toStrictEqual({
      exitCode: 0,
      stdout: `${tx.id}\n`,
      inputs: 1,
    });
    expect(Buffer.from(tx.getInput(0).txid ?? []).toString('hex')).toBe(outputs[0]?.txid);
    expect(tx.getOutput(0)).toStrictEqual({ amount, script: outputScriptFor(destination, 'mainnet') });
    expect(isWitnessValid(tx, 0, output.value, card)).toBe(true);
  });

  it('names the network and the server it asks', async () => {
    const options = { outputs: [largeOutput()], estimates: { 3: fakeFeeRate() } };
    const { run, http } = await runSend([fakeP2wpkhAddress('mainnet'), 'max'], options);
    const { networkNotice, serverNotice } = BTC_TX_MESSAGES;
    const { host } = new URL(http.requests[0]?.url ?? '');
    expect(run.stderr.split(YUBIKEY_MESSAGES.pinPrompt)[1]).toContain(
      `${networkNotice('mainnet')}\n${serverNotice(host)}\n`,
    );
  });

  it('asks for the PIN before anything else, again after the confirmation, and one touch per input', async () => {
    const outputs = [fakeUnspentOutput(), fakeUnspentOutput(), fakeUnspentOutput()];
    const { run, card } = await runSend([fakeP2wpkhAddress('mainnet'), 'max'], { outputs, estimates: { 3: 1 } });
    expect(run.exitCode).toBe(0);
    expect(card.headers.filter((header) => header === '00200082')).toHaveLength(2);
    const [beforePin, review, afterReview] = run.stderr.split(YUBIKEY_MESSAGES.pinPrompt);
    expect(beforePin).not.toContain(BTC_TX_MESSAGES.networkNotice('mainnet'));
    expect(review).toContain(BTC_SEND_MESSAGES.confirmQuestion);
    expect(afterReview).not.toContain(BTC_SEND_MESSAGES.confirmQuestion);
    expect(card.headers.filter((header) => header === '00880000')).toHaveLength(outputs.length);
    expect(run.stderr).toContain(`(3 of ${outputs.length})`);
  });

  it('shows the fee warning before the PIN that signs', async () => {
    const fastest = fakeFeeRate();
    const args = [fakeP2wpkhAddress('mainnet'), formatBtc(fakeSats(100_000n, 500_000n)), '--fee-rate'];
    const estimates = { 1: fastest, 3: fastest };
    const { run } = await runSend([...args, String(3 * fastest)], { outputs: [largeOutput()], estimates });
    const warning = BTC_TX_MESSAGES.feeRateWarning((3 * fastest).toFixed(1), fastest.toFixed(1));
    expect(run.stderr.indexOf(warning)).toBeGreaterThan(0);
    expect(run.stderr.indexOf(warning)).toBeLessThan(run.stderr.lastIndexOf(YUBIKEY_MESSAGES.pinPrompt));
  });
});

describe('runBtcSendCommand amounts and fees', () => {
  it('max sends everything confirmed with no change output', async () => {
    const outputs = [fakeUnspentOutput(), fakeUnspentOutput(), fakeUnspentOutput({ confirmed: false })];
    const args = [fakeP2wpkhAddress('mainnet'), 'max'];
    const { broadcast } = await runSend(args, { outputs, estimates: { 3: fakeFeeRate() } });
    const tx = broadcastOf(broadcast);
    expect({ inputs: tx.inputsLength, outputs: tx.outputsLength }).toStrictEqual({ inputs: 2, outputs: 1 });
  });

  it('uses --fee-rate over the estimate', async () => {
    const output = largeOutput();
    const amount = fakeSats(10_000n, 100_000n);
    const feeRate = fakeFeeRate();
    const args = [fakeP2wpkhAddress('mainnet'), formatBtc(amount), '--fee-rate', String(feeRate)];
    const { broadcast } = await runSend(args, { outputs: [output], estimates: { 3: feeRate + 1 } });
    const change = output.value - amount - BigInt(ONE_INPUT_WITH_CHANGE * feeRate);
    expect(broadcastOf(broadcast).getOutput(1).amount).toBe(change);
  });
});

describe('runBtcSendCommand session', () => {
  it('may send only the PIN, configuration key and Bitcoin signing commands', async () => {
    const options = { outputs: [largeOutput()], estimates: { 3: fakeFeeRate() } };
    const { run } = await runSend([fakeP2wpkhAddress('mainnet'), 'max'], options);
    expect(run.allowlists).toStrictEqual([CONFIG_KEY_COMMANDS, BITCOIN_SIGN_COMMANDS]);
  });
});

describe('runBtcSendCommand with a YubiKey pulled out at the end', () => {
  it('still succeeds with the transaction id, and warns', async () => {
    const options = { outputs: [largeOutput()], estimates: { 3: fakeFeeRate() } };
    const { run, broadcast } = await runSend([fakeP2wpkhAddress('mainnet'), 'max'], {
      ...options,
      pulledOutAfterBroadcast: true,
    });
    expect({ exitCode: run.exitCode, stdout: run.stdout }).toStrictEqual({
      exitCode: 0,
      stdout: `${broadcastOf(broadcast).id}\n`,
    });
    expect(run.stderr).toContain(GUARD_MESSAGES.closeFailed);
  });
});

describe('runBtcSendCommand payment screen', () => {
  it('shows the recipient, amount, fee, change and inputs of the payment it signs, before asking', async () => {
    const output = largeOutput();
    const destination = fakeP2wpkhAddress('mainnet');
    const [amount, feeRate] = [fakeSats(10_000n, 100_000n), fakeFeeRate()];
    const options = { outputs: [output], estimates: { 3: feeRate } };
    const { run, broadcast } = await runSend([destination, formatBtc(amount)], options);
    const change = broadcastOf(broadcast).getOutput(1).amount ?? 0n;
    const screen = [
      BTC_SEND_MESSAGES.confirmTitle,
      BTC_SEND_MESSAGES.toLine(destination),
      BTC_SEND_MESSAGES.amountLine(formatBtc(amount)),
      BTC_SEND_MESSAGES.feeLine(String(output.value - amount - change), feeRate.toFixed(1)),
      BTC_SEND_MESSAGES.changeLine(formatBtc(change)),
      BTC_SEND_MESSAGES.inputsLine(1),
    ].join('\n');
    expect(run.stderr).toContain(screen);
    expect(run.stderr.indexOf(screen)).toBeLessThan(run.stderr.indexOf(BTC_SEND_MESSAGES.confirmQuestion));
  });

  it('says there is no change when max is sent, and shows what the recipient gets', async () => {
    const options = { outputs: [fakeUnspentOutput(), fakeUnspentOutput()], estimates: { 3: fakeFeeRate() } };
    const { run, broadcast } = await runSend([fakeP2wpkhAddress('mainnet'), 'max'], options);
    const received = broadcastOf(broadcast).getOutput(0).amount ?? 0n;
    expect(run.stderr).toContain(`${BTC_SEND_MESSAGES.amountLine(formatBtc(received))}\n`);
    expect(run.stderr).toContain(`${BTC_SEND_MESSAGES.noChangeLine}\n${BTC_SEND_MESSAGES.inputsLine(2)}\n`);
  });
});

describe('runBtcSendCommand default fee rate', () => {
  it('pays at least 1 sat/vB when the estimate is lower', async () => {
    const output = largeOutput();
    const amount = fakeSats(10_000n, 100_000n);
    const estimates = { 3: faker.number.float({ min: 0.1, max: 0.9, fractionDigits: 2 }) };
    const args = [fakeP2wpkhAddress('mainnet'), formatBtc(amount)];
    const { run, broadcast } = await runSend(args, { outputs: [output], estimates });
    expect(run.exitCode).toBe(0);
    const change = output.value - amount - BigInt(ONE_INPUT_WITH_CHANGE);
    expect(broadcastOf(broadcast).getOutput(1).amount).toBe(change);
  });
});
