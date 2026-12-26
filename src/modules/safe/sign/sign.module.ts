import type { SignerAccess } from '#src/core/guard/guard.types.ts';
import type { SignModule, SignModuleDependencies } from '#src/modules/safe/sign/sign.types.ts';
import { chooseSigner, runSignCommand, checkSignArguments } from '#src/modules/safe/sign/sign.command.ts';

/**
 * Builds the sign module: the `ykwallet safe sign` command, bound to its dependencies.
 *
 * @param {SignModuleDependencies} deps - Stdout, the configuration and the network.
 *
 * @returns {SignModule} The command, and what its guard needs to know.
 */
export function createSignModule(deps: SignModuleDependencies): SignModule {
  return {
    choose: chooseSigner,
    run: (args: readonly string[], access: SignerAccess): Promise<void> => runSignCommand(args, access, deps),
    check: checkSignArguments,
  };
}
