import type { Wallet } from '#src/core/wallet/wallet.types.ts';
import { runFetchCommand, parseFetchArguments } from '#src/modules/safe/fetch/fetch.command.ts';
import type { FetchModule, FetchModuleDependencies } from '#src/modules/safe/fetch/fetch.types.ts';

/**
 * Builds the fetch module: the `ykwallet safe fetch` command, bound to its dependencies.
 *
 * @param {FetchModuleDependencies} deps - Stdout and the network.
 *
 * @returns {FetchModule} The command, ready for its route.
 */
export function createFetchModule(deps: FetchModuleDependencies): FetchModule {
  return {
    run: (args: readonly string[], wallet: Wallet): Promise<void> => runFetchCommand(args, wallet, deps),
    check: (args: readonly string[]): void => {
      parseFetchArguments(args);
    },
  };
}
