import { guardRoute } from '#src/core/router/guard-route.ts';
import type { Loader } from '#src/shared/async/async.types.ts';
import { routeOptions } from '#src/core/router/route-options.ts';
import type { SignModule } from '#src/modules/safe/sign/sign.types.ts';
import { SIGN_MESSAGES } from '#src/modules/safe/sign/sign.messages.ts';
import { SIGN_OPTIONS } from '#src/modules/safe/sign/sign.constants.ts';
import type { SignerChoice, SigningWallet } from '#src/core/wallet/wallet.types.ts';
import type { RouteGuard, CommandRoute, RouteGuardFor } from '#src/core/router/router.types.ts';

/**
 * Registers the `sign` module as the route `sign`, behind its guard.
 *
 * @param {Loader<SignModule>} load - Loads the `sign` module.
 * @param {Loader<RouteGuardFor<SignerChoice, SigningWallet>>} loadGuardFor - Loads what builds the guard that gives a
 * wallet the arguments accept.
 *
 * @returns {CommandRoute} The route, with its summary and help.
 */
export function createSignRoute(
  load: Loader<SignModule>,
  loadGuardFor: Loader<RouteGuardFor<SignerChoice, SigningWallet>>,
): CommandRoute {
  /**
   * Loads the guard that gives a wallet the arguments accept.
   *
   * @returns {Promise<RouteGuard<SigningWallet>>} The guard.
   */
  async function loadGuard(): Promise<RouteGuard<SigningWallet>> {
    const [guardFor, module] = await Promise.all([loadGuardFor(), load()]);
    return guardFor(module.choose);
  }

  return guardRoute(loadGuard, {
    kind: 'command',
    summary: SIGN_MESSAGES.summary,
    help: SIGN_MESSAGES.help,
    options: routeOptions(SIGN_OPTIONS, SIGN_MESSAGES.options),
    load,
  });
}
