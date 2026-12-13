import { runModeCommand, parseModeArguments } from '#src/modules/mode/mode.command.ts';
import type { ModeModule, ModeModuleDependencies } from '#src/modules/mode/mode.types.ts';

/**
 * Builds the mode module: the `ykwallet mode` command, bound to its dependencies.
 *
 * @param {ModeModuleDependencies} deps - The streams and the configuration.
 *
 * @returns {ModeModule} The command, ready to register as a route.
 */
export function createModeModule(deps: ModeModuleDependencies): ModeModule {
  return {
    run: (args: readonly string[]): Promise<number> => runModeCommand(args, deps),
    check: (args: readonly string[]): void => {
      parseModeArguments(args);
    },
  };
}
