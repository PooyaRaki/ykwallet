import { guardRoute } from '#src/core/router/guard-route.ts';
import { routeOptions } from '#src/core/router/route-options.ts';
import type { BitcoinWallet } from '#src/core/wallet/wallet.types.ts';
import type { BtcSendModule } from '#src/modules/btc/send/send.types.ts';
import { BTC_SEND_MESSAGES } from '#src/modules/btc/send/send.messages.ts';
import type { RouteGuard, CommandRoute } from '#src/core/router/router.types.ts';
import { MAX_AMOUNT, BTC_SEND_OPTIONS } from '#src/modules/btc/send/send.constants.ts';

/**
 * Registers the `btc send` module as the route `send` of the `btc` group, behind its guard.
 *
 * @param {BtcSendModule} module - The `btc send` module.
 * @param {RouteGuard<BitcoinWallet>} guard - Gives the wallet that pays.
 *
 * @returns {CommandRoute} The route, with its summary and its help.
 */
export function createBtcSendRoute(module: BtcSendModule, guard: RouteGuard<BitcoinWallet>): CommandRoute {
  return guardRoute(guard, {
    kind: 'command',
    names: ['send'],
    summary: BTC_SEND_MESSAGES.summary,
    help: BTC_SEND_MESSAGES.help,
    options: routeOptions(BTC_SEND_OPTIONS, BTC_SEND_MESSAGES.options),
    words: [[], [MAX_AMOUNT]],
    check: module.check,
    run: module.run,
  });
}
