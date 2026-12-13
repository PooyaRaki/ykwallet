import { runFetchCommand, parseFetchArguments } from '#src/modules/safe/fetch/fetch.command.ts';
import type { FetchModule, FetchModuleDependencies } from '#src/modules/safe/fetch/fetch.types.ts';

/**
 * Builds the fetch module: the `ykwallet safe fetch` command, bound to its dependencies.
 *
 * @param {FetchModuleDependencies} deps - The streams, the configuration and the network.
 *
 * @returns {FetchModule} The command, ready to register as a route.
 */
export function createFetchModule(deps: FetchModuleDependencies): FetchModule {
  return {
    run: (args: readonly string[]): Promise<number> => runFetchCommand(args, deps),
    check: (args: readonly string[]): void => {
      parseFetchArguments(args);
    },
  };
}
