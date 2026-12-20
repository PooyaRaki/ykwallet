import { MODE } from '#src/core/config/config.constants.ts';
import type { CommandRoute } from '#src/core/router/router.types.ts';
import type { BtcSendModule } from '#src/modules/btc/send/send.types.ts';
import { BTC_SEND_MESSAGES } from '#src/modules/btc/send/send.messages.ts';

/**
 * Registers the `btc send` module as the route `send` of the `btc` group.
 *
 * @param {BtcSendModule} module - The `btc send` module.
 *
 * @returns {CommandRoute} The route, with its summary, its help and the mode it runs in (online only).
 */
export function createBtcSendRoute(module: BtcSendModule): CommandRoute {
  return {
    kind: 'command',
    names: ['send'],
    summary: BTC_SEND_MESSAGES.summary,
    help: BTC_SEND_MESSAGES.help,
    mode: MODE.ONLINE,
    check: module.check,
    run: module.run,
  };
}
