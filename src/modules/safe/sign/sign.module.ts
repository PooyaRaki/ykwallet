import type { SigningWallet } from '#src/core/wallet/wallet.types.ts';
import type { SignModule, SignModuleDependencies } from '#src/modules/safe/sign/sign.types.ts';
import { chooseSigner, runSignCommand, checkSignArguments } from '#src/modules/safe/sign/sign.command.ts';

/**
 * Builds the sign module: the `ykwallet safe sign` command, bound to its dependencies.
 *
 * @param {SignModuleDependencies} deps - Stdout and the network.
 *
 * @returns {SignModule} The command, and which wallets its arguments accept.
 */
export function createSignModule(deps: SignModuleDependencies): SignModule {
  return {
    choose: chooseSigner,
    run: (args: readonly string[], wallet: SigningWallet): Promise<void> => runSignCommand(args, wallet, deps),
    check: checkSignArguments,
  };
}
