// The flow of `ykwallet btc balance`: the card's address, then what the Esplora server says it holds. No stdout here.
import type { BitcoinAccess } from '#src/core/guard/guard.types.ts';
import { p2wpkhAddress } from '#src/core/crypto/bitcoin-address.ts';
import type { UnspentOutput } from '#src/modules/btc/tx/tx.types.ts';
import { BTC_TX_MESSAGES } from '#src/modules/btc/tx/tx.messages.ts';
import { fetchUnspentOutputs } from '#src/modules/btc/api/esplora.ts';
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
 * Reports what the unlocked YubiKey's Bitcoin address holds: names the configured network and its Esplora server on
 * stderr, then asks that server for the address's unspent outputs. The address comes from the public key; nothing is
 * signed.
 *
 * @param {BitcoinAccess} access - The unlocked YubiKey and the terminal.
 * @param {BtcBalanceModuleDependencies} deps - The configuration and the network.
 *
 * @returns {Promise<BalanceReport>} The address, its confirmed and unconfirmed balance, and its outputs, largest first.
 * @throws {Error} If the configuration is invalid, or the server cannot be reached or answers wrong.
 */
export async function reportBalance(access: BitcoinAccess, deps: BtcBalanceModuleDependencies): Promise<BalanceReport> {
  const { stderr } = access.io;
  const { network, esplora } = (await deps.config.load(access.configSlot)).bitcoin;
  const baseUrl = esplora[network];
  stderr.write(`${BTC_TX_MESSAGES.networkNotice(network)}\n`);
  stderr.write(`${BTC_TX_MESSAGES.serverNotice(new URL(baseUrl).host)}\n`);

  const address = p2wpkhAddress(access.key.publicKey, network);
  const outputs = await fetchUnspentOutputs({ http: deps.http, baseUrl }, address);
  return {
    address,
    confirmed: sumOf(outputs, true),
    unconfirmed: sumOf(outputs, false),
    outputs: outputs.toSorted(byValueDescending),
  };
}
