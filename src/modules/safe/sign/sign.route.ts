import type { CommandRoute } from '#src/core/router/router.types.ts';
import type { SignModule } from '#src/modules/safe/sign/sign.types.ts';
import { SIGN_MESSAGES } from '#src/modules/safe/sign/sign.messages.ts';

/**
 * Registers the `sign` module as the route `sign`.
 *
 * @param {SignModule} module - The `sign` module.
 *
 * @returns {CommandRoute} The route, with its summary and help.
 */
export function createSignRoute(module: SignModule): CommandRoute {
  return {
    kind: 'command',
    names: ['sign'],
    summary: SIGN_MESSAGES.summary,
    help: SIGN_MESSAGES.help,
    check: module.check,
    run: module.run,
  };
}
