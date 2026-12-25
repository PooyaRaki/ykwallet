import type { CommandRoute } from '#src/core/router/router.types.ts';
import type { BtcBalanceModule } from '#src/modules/btc/balance/balance.types.ts';
import { BTC_BALANCE_MESSAGES } from '#src/modules/btc/balance/balance.messages.ts';

/**
 * Registers the `btc balance` module as the route `balance` of the `btc` group.
 *
 * @param {BtcBalanceModule} module - The `btc balance` module.
 *
 * @returns {CommandRoute} The route, with its summary and its help.
 */
export function createBtcBalanceRoute(module: BtcBalanceModule): CommandRoute {
  return {
    kind: 'command',
    names: ['balance'],
    summary: BTC_BALANCE_MESSAGES.summary,
    help: BTC_BALANCE_MESSAGES.help,
    check: module.check,
    run: module.run,
  };
}
