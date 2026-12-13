import { runSignCommand, parseCliArguments } from '#src/modules/safe/sign/sign.command.ts';
import type { SignModule, SignModuleDependencies } from '#src/modules/safe/sign/sign.types.ts';

/**
 * Builds the sign module: the `ykwallet safe sign` command, bound to its dependencies.
 *
 * @param {SignModuleDependencies} deps - The streams, signals and the YubiKey module.
 *
 * @returns {SignModule} The command, ready to register as a route.
 */
export function createSignModule(deps: SignModuleDependencies): SignModule {
  return {
    run: (args: readonly string[]): Promise<number> => runSignCommand(args, deps),
    check: (args: readonly string[]): void => {
      parseCliArguments(args);
    },
  };
}
