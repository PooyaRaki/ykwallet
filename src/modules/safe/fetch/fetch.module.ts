import type { CliCommand } from '#src/core/terminal/terminal.types.ts';
import { FETCH_MESSAGES } from '#src/modules/safe/fetch/fetch.messages.ts';
import { runFetchCommand } from '#src/modules/safe/fetch/fetch.command.ts';
import type { FetchModuleDependencies } from '#src/modules/safe/fetch/fetch.types.ts';

/**
 * Builds the fetch module: the `ykwallet fetch` command, bound to its dependencies.
 *
 * @param {FetchModuleDependencies} deps - The streams, the configuration and the network.
 *
 * @returns {CliCommand} The command, as the router lists, explains and runs it.
 */
export function createFetchModule(deps: FetchModuleDependencies): CliCommand {
  return {
    name: 'fetch',
    summary: FETCH_MESSAGES.summary,
    help: FETCH_MESSAGES.help,
    run: (args: readonly string[]): Promise<number> => runFetchCommand(args, deps),
  };
}
