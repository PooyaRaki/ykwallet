import type { GuardModule } from '#src/core/guard/guard.types.ts';
import type { SafeModule } from '#src/modules/safe/safe.types.ts';
import type { GroupRoute } from '#src/core/router/router.types.ts';
import { SAFE_MESSAGES } from '#src/modules/safe/safe.messages.ts';
import { createPushRoute } from '#src/modules/safe/push/push.route.ts';
import { createSignRoute } from '#src/modules/safe/sign/sign.route.ts';
import { createFetchRoute } from '#src/modules/safe/fetch/fetch.route.ts';

/**
 * Registers the Safe module as the group `safe`, holding the routes of its commands.
 *
 * @param {SafeModule} safe - The Safe module.
 * @param {Pick<GuardModule, 'card' | 'signer'>} guards - Unlock a YubiKey: any, or one that signs.
 *
 * @returns {GroupRoute} The group: `safe fetch`, `safe sign` and `safe push`.
 */
export function createSafeRoute(safe: SafeModule, guards: Pick<GuardModule, 'card' | 'signer'>): GroupRoute {
  return {
    kind: 'group',
    names: ['safe'],
    summary: SAFE_MESSAGES.summary,
    children: [
      createFetchRoute(safe.fetch, guards.card),
      createSignRoute(safe.sign, guards.signer),
      createPushRoute(safe.push, guards.card),
    ],
  };
}
