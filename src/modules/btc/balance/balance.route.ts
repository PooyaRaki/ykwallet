import { guardRoute } from '#src/core/router/guard-route.ts';
import type { BitcoinWallet } from '#src/core/wallet/wallet.types.ts';
import type { RouteGuard, CommandRoute } from '#src/core/router/router.types.ts';
import type { BtcBalanceModule } from '#src/modules/btc/balance/balance.types.ts';
import { BTC_BALANCE_MESSAGES } from '#src/modules/btc/balance/balance.messages.ts';

/**
 * Registers the `btc balance` module as the route `balance` of the `btc` group, behind its guard.
 *
 * @param {BtcBalanceModule} module - The `btc balance` module.
 * @param {RouteGuard<BitcoinWallet>} guard - Gives the wallet whose address is looked up.
 *
 * @returns {CommandRoute} The route, with its summary and its help.
 */
export function createBtcBalanceRoute(module: BtcBalanceModule, guard: RouteGuard<BitcoinWallet>): CommandRoute {
  return guardRoute(guard, {
    kind: 'command',
    names: ['balance'],
    summary: BTC_BALANCE_MESSAGES.summary,
    help: BTC_BALANCE_MESSAGES.help,
    check: module.check,
    run: module.run,
  });
}
