import type { BtcModule } from '#src/modules/btc/btc.types.ts';
import { BTC_MESSAGES } from '#src/modules/btc/btc.messages.ts';
import type { GroupRoute } from '#src/core/router/router.types.ts';
import { createBtcSendRoute } from '#src/modules/btc/send/send.route.ts';
import { createBtcAddressRoute } from '#src/modules/btc/address/address.route.ts';
import { createBtcBalanceRoute } from '#src/modules/btc/balance/balance.route.ts';

/**
 * Registers the Bitcoin module as the group `btc`, holding the routes of its commands.
 *
 * @param {BtcModule} btc - The Bitcoin module.
 *
 * @returns {GroupRoute} The group.
 */
export function createBtcRoute(btc: BtcModule): GroupRoute {
  return {
    kind: 'group',
    names: ['btc'],
    summary: BTC_MESSAGES.summary,
    children: [createBtcAddressRoute(btc.address), createBtcBalanceRoute(btc.balance), createBtcSendRoute(btc.send)],
  };
}
