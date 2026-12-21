import { routeOptions } from '#src/core/router/route-options.ts';
import type { CommandRoute } from '#src/core/router/router.types.ts';
import type { SignModule } from '#src/modules/safe/sign/sign.types.ts';
import { SIGN_MESSAGES } from '#src/modules/safe/sign/sign.messages.ts';
import { SIGN_OPTIONS } from '#src/modules/safe/sign/sign.constants.ts';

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
    options: routeOptions(SIGN_OPTIONS, SIGN_MESSAGES.options),
    check: module.check,
    run: module.run,
  };
}
