import type { Loader } from '#src/shared/async/async.types.ts';
import type { SafeModule } from '#src/modules/safe/safe.types.ts';
import { SAFE_MESSAGES } from '#src/modules/safe/safe.messages.ts';
import type { PushModule } from '#src/modules/safe/push/push.types.ts';
import type { SignModule } from '#src/modules/safe/sign/sign.types.ts';
import type { FetchModule } from '#src/modules/safe/fetch/fetch.types.ts';
import type { Wallet, SignerChoice, SigningWallet } from '#src/core/wallet/wallet.types.ts';
import type { Route, GroupRoute, RouteGuard, RouteGuardFor } from '#src/core/router/router.types.ts';

/**
 * Registers the Safe module as the group `safe`, holding the routes of its commands.
 *
 * @param {Loader<SafeModule>} loadSafe - Loads the Safe module.
 * @param {Loader<RouteGuard<Wallet>>} loadGuard - Loads the guard that gives the commands that sign nothing a wallet.
 * @param {Loader<RouteGuardFor<SignerChoice, SigningWallet>>} loadSignerGuard - Loads the guard that gives `sign` a
 * wallet its arguments accept.
 *
 * @returns {GroupRoute} The group: `safe fetch`, `safe sign` and `safe push`.
 */
export function createSafeRoute(
  loadSafe: Loader<SafeModule>,
  loadGuard: Loader<RouteGuard<Wallet>>,
  loadSignerGuard: Loader<RouteGuardFor<SignerChoice, SigningWallet>>,
): GroupRoute {
  /**
   * Loads the `fetch` module.
   *
   * @returns {Promise<FetchModule>} The module.
   */
  async function loadFetch(): Promise<FetchModule> {
    return await (await loadSafe()).fetch();
  }

  /**
   * Loads the `sign` module.
   *
   * @returns {Promise<SignModule>} The module.
   */
  async function loadSign(): Promise<SignModule> {
    return await (await loadSafe()).sign();
  }

  /**
   * Loads the `push` module.
   *
   * @returns {Promise<PushModule>} The module.
   */
  async function loadPush(): Promise<PushModule> {
    return await (await loadSafe()).push();
  }

  return {
    kind: 'group',
    summary: SAFE_MESSAGES.summary,
    children: [
      {
        names: ['fetch'],
        load: async (): Promise<Route> =>
          (await import('#src/modules/safe/fetch/fetch.route.ts')).createFetchRoute(loadFetch, loadGuard),
      },
      {
        names: ['sign'],
        load: async (): Promise<Route> =>
          (await import('#src/modules/safe/sign/sign.route.ts')).createSignRoute(loadSign, loadSignerGuard),
      },
      {
        names: ['push'],
        load: async (): Promise<Route> =>
          (await import('#src/modules/safe/push/push.route.ts')).createPushRoute(loadPush, loadGuard),
      },
    ],
  };
}
