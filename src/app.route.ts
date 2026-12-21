// The root routes, as Nest's RouterModule.register: each feature module's route, in the order the overview lists them.
import type { AppModules } from '#src/app.types.ts';
import type { Route } from '#src/core/router/router.types.ts';
import { createHelpRoute } from '#src/modules/help/help.route.ts';
import { createModeRoute } from '#src/modules/mode/mode.route.ts';
import { createSafeRoute } from '#src/modules/safe/safe.route.ts';
import { createSetupRoute } from '#src/modules/setup/setup.route.ts';
import { createConfigRoute } from '#src/modules/config/config.route.ts';
import { createAddressRoute } from '#src/modules/address/address.route.ts';
import { createVersionRoute } from '#src/modules/version/version.route.ts';

/**
 * Registers every feature module as a top-level route.
 *
 * @param {AppModules} modules - The feature modules.
 *
 * @returns {readonly Route[]} The commands setup, mode, config, address and safe, then the help and version flags.
 */
export function createAppRoutes(modules: AppModules): readonly Route[] {
  return [
    createSetupRoute(modules.setup),
    createModeRoute(modules.mode),
    createConfigRoute(modules.config),
    createAddressRoute(modules.address),
    createSafeRoute(modules.safe),
    createHelpRoute(modules.help),
    createVersionRoute(modules.version),
  ];
}
