// The root routes, as Nest's RouterModule.register: each feature module's route, in the order the overview lists them.
import type { AppModules } from '#src/app.types.ts';
import type { Route } from '#src/core/router/router.types.ts';
import { createBtcRoute } from '#src/modules/btc/btc.route.ts';
import { createHelpRoute } from '#src/modules/help/help.route.ts';
import { createModeRoute } from '#src/modules/mode/mode.route.ts';
import { createSafeRoute } from '#src/modules/safe/safe.route.ts';
import { createSetupRoute } from '#src/modules/setup/setup.route.ts';
import { createConfigRoute } from '#src/modules/config/config.route.ts';
import { createUpdateRoute } from '#src/modules/update/update.route.ts';
import { createAddressRoute } from '#src/modules/address/address.route.ts';
import { createVersionRoute } from '#src/modules/version/version.route.ts';
import { createCompletionRoute } from '#src/modules/completion/completion.route.ts';

/**
 * Registers every feature module as a top-level route.
 *
 * @param {AppModules} modules - The feature modules.
 *
 * @returns {readonly Route[]} The commands setup, mode, config, update, completion, address, safe and btc, then the help and version flags.
 */
export function createAppRoutes(modules: AppModules): readonly Route[] {
  return [
    createSetupRoute(modules.setup),
    createModeRoute(modules.mode),
    createConfigRoute(modules.config),
    createUpdateRoute(modules.update),
    createCompletionRoute(modules.completion),
    createAddressRoute(modules.address),
    createSafeRoute(modules.safe),
    createBtcRoute(modules.btc),
    createHelpRoute(modules.help),
    createVersionRoute(modules.version),
  ];
}
