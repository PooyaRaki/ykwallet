import { guardRoute } from '#src/core/router/guard-route.ts';
import type { Loader } from '#src/shared/async/async.types.ts';
import { routeOptions } from '#src/core/router/route-options.ts';
import type { BitcoinWallet } from '#src/core/wallet/wallet.types.ts';
import type { BtcSendModule } from '#src/modules/btc/send/send.types.ts';
import { BTC_SEND_MESSAGES } from '#src/modules/btc/send/send.messages.ts';
import type { RouteGuard, CommandRoute } from '#src/core/router/router.types.ts';
import { MAX_AMOUNT, BTC_SEND_OPTIONS } from '#src/modules/btc/send/send.constants.ts';

/**
 * Registers the `btc send` module as the route `send` of the `btc` group, behind its guard.
 *
 * @param {Loader<BtcSendModule>} load - Loads the `btc send` module.
 * @param {Loader<RouteGuard<BitcoinWallet>>} loadGuard - Loads the guard, which gives the wallet that pays.
 *
 * @returns {CommandRoute} The route, with its summary and its help.
 */
export function createBtcSendRoute(
  load: Loader<BtcSendModule>,
  loadGuard: Loader<RouteGuard<BitcoinWallet>>,
): CommandRoute {
  return guardRoute(loadGuard, {
    kind: 'command',
    summary: BTC_SEND_MESSAGES.summary,
    help: BTC_SEND_MESSAGES.help,
    options: routeOptions(BTC_SEND_OPTIONS, BTC_SEND_MESSAGES.options),
    words: [[], [MAX_AMOUNT]],
    load,
  });
}
