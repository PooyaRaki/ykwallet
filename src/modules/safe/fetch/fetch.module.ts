import type { CardAccess } from '#src/core/guard/guard.types.ts';
import { runFetchCommand, parseFetchArguments } from '#src/modules/safe/fetch/fetch.command.ts';
import type { FetchModule, FetchModuleDependencies } from '#src/modules/safe/fetch/fetch.types.ts';

/**
 * Builds the fetch module: the `ykwallet safe fetch` command, bound to its dependencies.
 *
 * @param {FetchModuleDependencies} deps - Stdout, the configuration and the network.
 *
 * @returns {FetchModule} The command, ready for its guarded route.
 */
export function createFetchModule(deps: FetchModuleDependencies): FetchModule {
  return {
    run: (args: readonly string[], access: CardAccess): Promise<void> => runFetchCommand(args, access, deps),
    check: (args: readonly string[]): void => {
      parseFetchArguments(args);
    },
  };
}
