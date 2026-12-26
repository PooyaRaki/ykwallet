import type { BtcModule } from '#src/modules/btc/btc.types.ts';
import { BTC_MESSAGES } from '#src/modules/btc/btc.messages.ts';
import type { BitcoinWallet } from '#src/core/wallet/wallet.types.ts';
import { createBtcSendRoute } from '#src/modules/btc/send/send.route.ts';
import type { GroupRoute, RouteGuard } from '#src/core/router/router.types.ts';
import { createBtcAddressRoute } from '#src/modules/btc/address/address.route.ts';
import { createBtcBalanceRoute } from '#src/modules/btc/balance/balance.route.ts';

/**
 * Registers the Bitcoin module as the group `btc`, holding the routes of its commands.
 *
 * @param {BtcModule} btc - The Bitcoin module.
 * @param {RouteGuard<BitcoinWallet>} guard - Gives each command a wallet with a Bitcoin key.
 *
 * @returns {GroupRoute} The group.
 */
export function createBtcRoute(btc: BtcModule, guard: RouteGuard<BitcoinWallet>): GroupRoute {
  return {
    kind: 'group',
    names: ['btc'],
    summary: BTC_MESSAGES.summary,
    children: [
      createBtcAddressRoute(btc.address, guard),
      createBtcBalanceRoute(btc.balance, guard),
      createBtcSendRoute(btc.send, guard),
    ],
  };
}
