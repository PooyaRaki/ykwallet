import { runSetupCommand, parseSetupArguments } from '#src/modules/setup/setup.command.ts';
import type { SetupModule, SetupModuleDependencies } from '#src/modules/setup/setup.types.ts';

/**
 * Builds the setup module: the `ykwallet setup` command, bound to its dependencies.
 *
 * @param {SetupModuleDependencies} deps - The streams, signals, the YubiKey module, the random source and the clock.
 *
 * @returns {SetupModule} The command, ready to register as a route.
 */
export function createSetupModule(deps: SetupModuleDependencies): SetupModule {
  return {
    run: (args: readonly string[]): Promise<number> => runSetupCommand(args, deps),
    check: (args: readonly string[]): void => {
      parseSetupArguments(args);
    },
  };
}
