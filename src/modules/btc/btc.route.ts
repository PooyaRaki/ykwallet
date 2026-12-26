import type { BtcModule } from '#src/modules/btc/btc.types.ts';
import type { Loader } from '#src/shared/async/async.types.ts';
import { BTC_MESSAGES } from '#src/modules/btc/btc.messages.ts';
import type { BitcoinWallet } from '#src/core/wallet/wallet.types.ts';
import type { BtcSendModule } from '#src/modules/btc/send/send.types.ts';
import type { BtcAddressModule } from '#src/modules/btc/address/address.types.ts';
import type { BtcBalanceModule } from '#src/modules/btc/balance/balance.types.ts';
import type { Route, GroupRoute, RouteGuard } from '#src/core/router/router.types.ts';

/**
 * Registers the Bitcoin module as the group `btc`, holding the routes of its commands.
 *
 * @param {Loader<BtcModule>} loadBtc - Loads the Bitcoin module.
 * @param {Loader<RouteGuard<BitcoinWallet>>} loadGuard - Loads the guard that gives each command a wallet with a Bitcoin
 * key.
 *
 * @returns {GroupRoute} The group.
 */
export function createBtcRoute(loadBtc: Loader<BtcModule>, loadGuard: Loader<RouteGuard<BitcoinWallet>>): GroupRoute {
  /**
   * Loads the `btc address` module.
   *
   * @returns {Promise<BtcAddressModule>} The module.
   */
  async function loadAddress(): Promise<BtcAddressModule> {
    return await (await loadBtc()).address();
  }

  /**
   * Loads the `btc balance` module.
   *
   * @returns {Promise<BtcBalanceModule>} The module.
   */
  async function loadBalance(): Promise<BtcBalanceModule> {
    return await (await loadBtc()).balance();
  }

  /**
   * Loads the `btc send` module.
   *
   * @returns {Promise<BtcSendModule>} The module.
   */
  async function loadSend(): Promise<BtcSendModule> {
    return await (await loadBtc()).send();
  }

  return {
    kind: 'group',
    summary: BTC_MESSAGES.summary,
    children: [
      {
        names: ['address'],
        load: async (): Promise<Route> =>
          (await import('#src/modules/btc/address/address.route.ts')).createBtcAddressRoute(loadAddress, loadGuard),
      },
      {
        names: ['balance'],
        load: async (): Promise<Route> =>
          (await import('#src/modules/btc/balance/balance.route.ts')).createBtcBalanceRoute(loadBalance, loadGuard),
      },
      {
        names: ['send'],
        load: async (): Promise<Route> =>
          (await import('#src/modules/btc/send/send.route.ts')).createBtcSendRoute(loadSend, loadGuard),
      },
    ],
  };
}
