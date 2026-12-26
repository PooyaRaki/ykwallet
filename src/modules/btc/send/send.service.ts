// The flow of `ykwallet btc send`: plan, show, confirm, sign on the card, broadcast. No stdout here.
import { formatBtc } from '#src/modules/btc/tx/amount.ts';
import { writeLine } from '#src/core/terminal/painter.ts';
import { planSpend } from '#src/modules/btc/tx/spend-plan.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { errorMessage } from '#src/shared/text/error-message.ts';
import { feeWarnings } from '#src/modules/btc/tx/fee-warnings.ts';
import { MIN_FEE_RATE } from '#src/modules/btc/tx/tx.constants.ts';
import type { BitcoinAccess } from '#src/core/guard/guard.types.ts';
import { isAnsweredYes } from '#src/core/terminal/yes-no-prompt.ts';
import { p2wpkhAddress } from '#src/core/crypto/bitcoin-address.ts';
import type { PromptIo } from '#src/core/terminal/terminal.types.ts';
import { BTC_TX_MESSAGES } from '#src/modules/btc/tx/tx.messages.ts';
import { outputScriptFor } from '#src/modules/btc/tx/destination.ts';
import type { BitcoinNetwork } from '#src/shared/bitcoin/bitcoin.types.ts';
import { BTC_SEND_MESSAGES } from '#src/modules/btc/send/send.messages.ts';
import { assertFundingOutput } from '#src/modules/btc/tx/funding-output.ts';
import type { EsploraDependencies } from '#src/modules/btc/api/api.types.ts';
import { ESPLORA_TARGET_BLOCKS } from '#src/modules/btc/api/api.constants.ts';
import { EsploraStatusError } from '#src/modules/btc/api/esplora-status-error.ts';
import type { PaymentNetwork, PlannedPayment } from '#src/modules/btc/send/send.types.ts';
import type { SendRequest, BtcSendModuleDependencies } from '#src/modules/btc/send/send.types.ts';
import { HTTP_CLIENT_ERROR, MAX_ESTIMATED_FEE_RATE } from '#src/modules/btc/send/send.constants.ts';
import { inputDigests, buildTransaction, finalizeTransaction } from '#src/modules/btc/tx/transaction.ts';
import type { SpendPlan, FeeEstimates, SpendScripts, SignedTransaction } from '#src/modules/btc/tx/tx.types.ts';
import {
  fetchFeeEstimates,
  fetchRawTransaction,
  fetchUnspentOutputs,
  broadcastTransaction,
} from '#src/modules/btc/api/esplora.ts';

/**
 * Loads the network, names it and its server on stderr, and checks the recipient belongs to it, before any request is
 * sent.
 *
 * @param {SendRequest} request - The payment as typed.
 * @param {BitcoinAccess} access - The unlocked YubiKey, whose configuration names the network, and the terminal.
 * @param {BtcSendModuleDependencies} deps - The configuration and the network.
 *
 * @returns {Promise<PaymentNetwork>} The network, its Esplora server, and the recipient's output script.
 * @throws {Error} If the configuration is invalid or the recipient is not an address of the network.
 */
async function openPayment(
  request: SendRequest,
  access: BitcoinAccess,
  deps: BtcSendModuleDependencies,
): Promise<PaymentNetwork> {
  const { network, esplora } = (await deps.config.load(access.configSlot)).bitcoin;
  const baseUrl = esplora[network];
  access.io.stderr.write(`${BTC_TX_MESSAGES.networkNotice(network)}\n`);
  access.io.stderr.write(`${BTC_TX_MESSAGES.serverNotice(new URL(baseUrl).host)}\n`);
  return {
    network,
    server: { http: deps.http, baseUrl },
    recipientScript: outputScriptFor(request.destination, network),
  };
}

/**
 * Picks the fee rate: the typed one, or the server's estimate when it is plausible.
 *
 * @param {number | undefined} typed - The rate from `--fee-rate`, in sat/vB.
 * @param {number} estimate - The server's 3-block estimate, in sat/vB.
 *
 * @returns {number} The rate, at least {@link MIN_FEE_RATE}.
 * @throws {Error} `estimateTooHigh` if no rate was typed and the estimate is above {@link MAX_ESTIMATED_FEE_RATE}.
 */
function pickFeeRate(typed: number | undefined, estimate: number): number {
  if (typed !== undefined) {
    return typed;
  }
  if (estimate > MAX_ESTIMATED_FEE_RATE) {
    throw new Error(BTC_SEND_MESSAGES.estimateTooHigh(String(estimate), String(MAX_ESTIMATED_FEE_RATE)));
  }
  return Math.max(estimate, MIN_FEE_RATE);
}

/**
 * Checks every output a plan spends against the transaction that made it, so no value rests on the server's word. Each
 * transaction is fetched once, however many of the outputs it made.
 *
 * @param {SpendPlan} plan - The planned payment.
 * @param {Uint8Array} script - The card's own output script.
 * @param {EsploraDependencies} esplora - The network and the server's base URL.
 * @param {PromptIo} io - Where the progress line is written.
 *
 * @throws {Error} If a transaction cannot be fetched, or does not make the output as listed.
 */
async function verifyInputs(
  plan: SpendPlan,
  script: Uint8Array,
  esplora: EsploraDependencies,
  io: PromptIo,
): Promise<void> {
  writeLine(io.stderr, `${EMOJI.step} ${BTC_SEND_MESSAGES.checkingOutputs(plan.inputs.length)}`, 'muted');
  const fetched = new Map<string, string>();
  for (const input of plan.inputs) {
    const raw = fetched.get(input.txid) ?? (await fetchRawTransaction(esplora, input.txid));
    fetched.set(input.txid, raw);
    assertFundingOutput(raw, input, script);
  }
}

/**
 * Plans the payment from what the Esplora server reports: the address's outputs, not checked yet, and the fee
 * estimates.
 *
 * @param {SendRequest} request - The payment as typed.
 * @param {string} address - The card's address, whose outputs are spent.
 * @param {SpendScripts} scripts - The recipient's output script (checked against the network) and the change script
 * (the card's own address).
 * @param {EsploraDependencies} esplora - The network and the server's base URL.
 *
 * @returns {Promise<{ plan: SpendPlan; estimates: FeeEstimates }>} The plan and the estimates it was judged against.
 * @throws {Error} If the server fails or gives no plausible 3-block estimate, or the confirmed funds do not cover the
 * payment.
 */
async function planPayment(
  request: SendRequest,
  address: string,
  scripts: SpendScripts,
  esplora: EsploraDependencies,
): Promise<{ plan: SpendPlan; estimates: FeeEstimates }> {
  const outputs = await fetchUnspentOutputs(esplora, address);
  const estimates = await fetchFeeEstimates(esplora);
  const feeRate = pickFeeRate(request.feeRate, estimates[ESPLORA_TARGET_BLOCKS]);
  const plan = planSpend({ ...scripts, outputs, amount: request.amount, feeRate });
  return { plan, estimates };
}

/**
 * Shows the payment on stderr, then every warning in the warning colour.
 *
 * @param {SpendPlan} plan - The payment that will be signed.
 * @param {string} destination - The recipient's address, in full.
 * @param {readonly string[]} warnings - The warnings about the fee and the network.
 * @param {PromptIo} io - Where the lines are written.
 */
function showPayment(plan: SpendPlan, destination: string, warnings: readonly string[], io: PromptIo): void {
  const rate = (Number(plan.fee) / plan.vsize).toFixed(1);
  const change =
    plan.changeValue === undefined
      ? BTC_SEND_MESSAGES.noChangeLine
      : BTC_SEND_MESSAGES.changeLine(formatBtc(plan.changeValue));
  writeLine(io.stderr, BTC_SEND_MESSAGES.confirmTitle, 'heading');
  for (const line of [
    BTC_SEND_MESSAGES.toLine(destination),
    BTC_SEND_MESSAGES.amountLine(formatBtc(plan.recipientValue)),
    BTC_SEND_MESSAGES.feeLine(String(plan.fee), rate),
    change,
    BTC_SEND_MESSAGES.inputsLine(plan.inputs.length),
  ]) {
    io.stderr.write(`${line}\n`);
  }
  for (const warning of warnings) {
    writeLine(io.stderr, `${EMOJI.alert} ${warning}`, 'warning');
  }
}

/**
 * Lists what the user should know before signing: the fee warnings, and on signet that the key also holds mainnet funds.
 *
 * @param {SpendPlan} plan - The payment that will be signed.
 * @param {FeeEstimates} estimates - The server's estimates, to judge the fee against.
 * @param {BitcoinNetwork} network - The configured network.
 *
 * @returns {readonly string[]} The warnings; none for a normal mainnet payment.
 */
function paymentWarnings(plan: SpendPlan, estimates: FeeEstimates, network: BitcoinNetwork): readonly string[] {
  const warnings = feeWarnings(plan, estimates);
  return network === 'mainnet' ? warnings : [...warnings, BTC_SEND_MESSAGES.signetWarning];
}

/**
 * Shows the payment and its warnings, then asks to sign it; the default is No.
 *
 * @param {SpendPlan} plan - The payment that will be signed.
 * @param {string} destination - The recipient's address, in full.
 * @param {readonly string[]} warnings - The warnings about the fee and the network.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @throws {Error} `aborted` on any answer but `y`.
 */
async function confirmPayment(
  plan: SpendPlan,
  destination: string,
  warnings: readonly string[],
  io: PromptIo,
): Promise<void> {
  showPayment(plan, destination, warnings, io);
  if (!(await isAnsweredYes(BTC_SEND_MESSAGES.confirmQuestion, false, io))) {
    throw new Error(BTC_SEND_MESSAGES.aborted);
  }
}

/**
 * Has the user review the planned payment with the card locked, then signs it: the user PIN again, then one touch per
 * input.
 *
 * @param {PlannedPayment} payment - The plan and the recipient's output script.
 * @param {BitcoinAccess} access - The YubiKey that pays.
 * @param {() => Promise<void>} review - Shows the payment and asks; throws when it is not confirmed.
 *
 * @returns {Promise<SignedTransaction>} The signed transaction, its signatures and fee checked.
 * @throws {Error} If the review stops, the card changed, the PIN is refused, a card command fails, or a signature or
 * the fee does not check.
 */
async function signPayment(
  payment: PlannedPayment,
  access: BitcoinAccess,
  review: () => Promise<void>,
): Promise<SignedTransaction> {
  const { publicKey } = access.key;
  const tx = buildTransaction(payment.plan, payment.recipientScript, publicKey);
  const signatures = await access.reviewAndSign(inputDigests(tx, payment.plan, publicKey), review);
  return finalizeTransaction(tx, payment.plan, publicKey, signatures);
}

/**
 * Whether the server read the payment and refused it (HTTP 4xx). A 5xx can come from a proxy in front of the server,
 * after the payment reached it.
 *
 * @param {unknown} error - What the broadcast failed with.
 *
 * @returns {boolean} `true` for a refusal.
 */
function isRefusal(error: unknown): boolean {
  return (
    error instanceof EsploraStatusError &&
    error.status >= HTTP_CLIENT_ERROR.FIRST &&
    error.status <= HTTP_CLIENT_ERROR.LAST
  );
}

/**
 * Broadcasts the signed payment. The transaction id is shown first, so it is on the screen even if the program is
 * stopped meanwhile. A refusal gives the server's reason; any other failure warns that the payment may still go
 * through, and says when it is safe to send it again.
 *
 * @param {EsploraDependencies} server - The network and the server's base URL.
 * @param {SignedTransaction} signed - The signed transaction.
 * @param {PromptIo} io - Where the id and the warning are written.
 *
 * @returns {Promise<string>} The transaction id.
 * @throws {Error} If the server refuses the transaction, does not answer, or answers another id.
 */
async function broadcastPayment(server: EsploraDependencies, signed: SignedTransaction, io: PromptIo): Promise<string> {
  writeLine(io.stderr, `${EMOJI.step} ${BTC_SEND_MESSAGES.sending(signed.txid)}`, 'muted');
  try {
    return await broadcastTransaction(server, signed);
  } catch (error) {
    if (isRefusal(error)) {
      throw new Error(BTC_SEND_MESSAGES.broadcastRefused(errorMessage(error), signed.txid), { cause: error });
    }
    writeLine(io.stderr, `${EMOJI.alert} ${BTC_SEND_MESSAGES.maybeSent(signed.txid)}`, 'warning');
    throw error;
  }
}

/**
 * Sends bitcoin from the address of the unlocked YubiKey. The flow:
 *
 * 1. Load the configuration, name the network on stderr, and check the recipient belongs to it, before any request.
 * 2. Fetch the address's outputs and the fee estimates, plan the payment (confirmed outputs only, RBF), and check each
 *    output it spends against the transaction that made it.
 * 3. Lock the card, show the payment and every warning, and ask; anything but `y` stops here, before the second PIN.
 * 4. Verify the user PIN again and sign each input (one touch each).
 * 5. Check the signatures and the fee, show the transaction id, and broadcast; the server must answer that same id. A
 *    failed broadcast says what to check before sending again.
 *
 * @param {SendRequest} request - The payment as typed.
 * @param {BitcoinAccess} access - The unlocked YubiKey and the terminal.
 * @param {BtcSendModuleDependencies} deps - The configuration and the network.
 *
 * @returns {Promise<string>} The id of the broadcast transaction.
 * @throws {Error} If the recipient is not an address of the network, the plan fails, the user does not confirm
 * (`aborted`), the card refuses, a signature or the fee does not check, or the server refuses the transaction.
 */
export async function sendBitcoin(
  request: SendRequest,
  access: BitcoinAccess,
  deps: BtcSendModuleDependencies,
): Promise<string> {
  const { io } = access;
  const { network, server, recipientScript } = await openPayment(request, access, deps);

  const address = p2wpkhAddress(access.key.publicKey, network);
  const changeScript = outputScriptFor(address, network);
  const { plan, estimates } = await planPayment(request, address, { recipientScript, changeScript }, server);
  await verifyInputs(plan, changeScript, server, io);

  const warnings = paymentWarnings(plan, estimates, network);
  const signed = await signPayment({ plan, recipientScript }, access, () =>
    confirmPayment(plan, request.destination, warnings, io),
  );
  return await broadcastPayment(server, signed, io);
}
