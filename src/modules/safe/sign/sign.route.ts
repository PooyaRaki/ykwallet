import { guardRoute } from '#src/core/router/guard-route.ts';
import { routeOptions } from '#src/core/router/route-options.ts';
import type { SignModule } from '#src/modules/safe/sign/sign.types.ts';
import { SIGN_MESSAGES } from '#src/modules/safe/sign/sign.messages.ts';
import { SIGN_OPTIONS } from '#src/modules/safe/sign/sign.constants.ts';
import type { CommandRoute, RouteGuardFor } from '#src/core/router/router.types.ts';
import type { SignerChoice, SigningWallet } from '#src/core/wallet/wallet.types.ts';

/**
 * Registers the `sign` module as the route `sign`, behind its guard.
 *
 * @param {SignModule} module - The `sign` module.
 * @param {RouteGuardFor<SignerChoice, SigningWallet>} guardFor - Builds the guard that gives a wallet the arguments accept.
 *
 * @returns {CommandRoute} The route, with its summary and help.
 */
export function createSignRoute(
  module: SignModule,
  guardFor: RouteGuardFor<SignerChoice, SigningWallet>,
): CommandRoute {
  return guardRoute(guardFor(module.choose), {
    kind: 'command',
    names: ['sign'],
    summary: SIGN_MESSAGES.summary,
    help: SIGN_MESSAGES.help,
    options: routeOptions(SIGN_OPTIONS, SIGN_MESSAGES.options),
    check: module.check,
    run: module.run,
  });
}
