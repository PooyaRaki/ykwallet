import type { SafeModule } from '#src/modules/safe/safe.types.ts';
import { SAFE_MESSAGES } from '#src/modules/safe/safe.messages.ts';
import { createPushRoute } from '#src/modules/safe/push/push.route.ts';
import { createSignRoute } from '#src/modules/safe/sign/sign.route.ts';
import { createFetchRoute } from '#src/modules/safe/fetch/fetch.route.ts';
import type { Wallet, SignerChoice, SigningWallet } from '#src/core/wallet/wallet.types.ts';
import type { GroupRoute, RouteGuard, RouteGuardFor } from '#src/core/router/router.types.ts';

/**
 * Registers the Safe module as the group `safe`, holding the routes of its commands.
 *
 * @param {SafeModule} safe - The Safe module.
 * @param {RouteGuard<Wallet>} guard - Gives the commands that sign nothing a wallet.
 * @param {RouteGuardFor<SignerChoice, SigningWallet>} signerGuard - Gives `sign` a wallet its arguments accept.
 *
 * @returns {GroupRoute} The group: `safe fetch`, `safe sign` and `safe push`.
 */
export function createSafeRoute(
  safe: SafeModule,
  guard: RouteGuard<Wallet>,
  signerGuard: RouteGuardFor<SignerChoice, SigningWallet>,
): GroupRoute {
  return {
    kind: 'group',
    names: ['safe'],
    summary: SAFE_MESSAGES.summary,
    children: [
      createFetchRoute(safe.fetch, guard),
      createSignRoute(safe.sign, signerGuard),
      createPushRoute(safe.push, guard),
    ],
  };
}
