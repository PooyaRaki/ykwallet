// The flow of `ykwallet btc balance`: the card's address, then what the Esplora server says it holds. No stdout here.
import type { UnspentOutput } from '#src/modules/btc/tx/tx.types.ts';
import { BTC_TX_MESSAGES } from '#src/modules/btc/tx/tx.messages.ts';
import { fetchUnspentOutputs } from '#src/modules/btc/api/esplora.ts';
import type { InteractivePhase } from '#src/core/terminal/terminal.types.ts';
import { totalValue, byValueDescending } from '#src/modules/btc/tx/unspent-outputs.ts';
import type { BalanceReport, BtcBalanceModuleDependencies } from '#src/modules/btc/balance/balance.types.ts';

/**
 * Adds up the value of the outputs that are, or are not, confirmed.
 *
 * @param {readonly UnspentOutput[]} outputs - The outputs.
 * @param {boolean} isConfirmed - Which outputs to add.
 *
 * @returns {bigint} Satoshis.
 */
function sumOf(outputs: readonly UnspentOutput[], isConfirmed: boolean): bigint {
  return totalValue(outputs.filter((output) => output.confirmed === isConfirmed));
}

/**
 * Reports what a YubiKey's Bitcoin address holds, with the terminal already in raw mode. The flow:
 *
 * 1. Load the configuration, which asks for the PIN when there is one to unlock, and name the Bitcoin network
 *    and its server on stderr.
 * 2. Discover the connected YubiKeys, read-only, under the Bitcoin card policy, and pick one. This step asks for no
 *    PIN: the address comes from the public key, and nothing is signed.
 * 3. Ask the network's Esplora server for the address's unspent outputs.
 *
 * @param {InteractivePhase} phase - The raw terminal and the installed signal handlers.
 * @param {BtcBalanceModuleDependencies} deps - The streams, the YubiKey and config modules, and the network.
 *
 * @returns {Promise<BalanceReport>} The address, its confirmed and unconfirmed balance, and its outputs, largest first.
 * @throws {Error} If the configuration is invalid, no key is chosen, or the server cannot be reached or answers wrong.
 */
export async function reportBalance(
  phase: InteractivePhase,
  deps: BtcBalanceModuleDependencies,
): Promise<BalanceReport> {
  const io = { terminal: phase.terminal, stderr: deps.stderr };
  const { network, esplora } = (await deps.config.load({ io, guard: phase.signalHandlers.guardSession })).bitcoin;
  const baseUrl = esplora[network];
  io.stderr.write(`${BTC_TX_MESSAGES.networkNotice(network)}\n`);
  io.stderr.write(`${BTC_TX_MESSAGES.serverNotice(new URL(baseUrl).host)}\n`);

  const keys = await deps.yubiKey.discoverBitcoin('refuse', network);
  const { address } = await deps.yubiKey.select(keys, undefined, io);

  const outputs = await fetchUnspentOutputs({ http: deps.http, baseUrl }, address);
  return {
    address,
    confirmed: sumOf(outputs, true),
    unconfirmed: sumOf(outputs, false),
    outputs: outputs.toSorted(byValueDescending),
  };
}
