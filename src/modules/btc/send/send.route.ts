import { routeOptions } from '#src/core/router/route-options.ts';
import type { CommandRoute } from '#src/core/router/router.types.ts';
import type { BtcSendModule } from '#src/modules/btc/send/send.types.ts';
import { BTC_SEND_MESSAGES } from '#src/modules/btc/send/send.messages.ts';
import { MAX_AMOUNT, BTC_SEND_OPTIONS } from '#src/modules/btc/send/send.constants.ts';

/**
 * Registers the `btc send` module as the route `send` of the `btc` group.
 *
 * @param {BtcSendModule} module - The `btc send` module.
 *
 * @returns {CommandRoute} The route, with its summary and its help.
 */
export function createBtcSendRoute(module: BtcSendModule): CommandRoute {
  return {
    kind: 'command',
    names: ['send'],
    summary: BTC_SEND_MESSAGES.summary,
    help: BTC_SEND_MESSAGES.help,
    options: routeOptions(BTC_SEND_OPTIONS, BTC_SEND_MESSAGES.options),
    words: [[], [MAX_AMOUNT]],
    check: module.check,
    run: module.run,
  };
}
