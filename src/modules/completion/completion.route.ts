import type { Loader } from '#src/shared/async/async.types.ts';
import { SHELL } from '#src/modules/completion/completion.constants.ts';
import type { CompletionModule } from '#src/modules/completion/completion.types.ts';
import { COMPLETION_MESSAGES } from '#src/modules/completion/completion.messages.ts';
import type { Route, GroupRoute, CommandRoute } from '#src/core/router/router.types.ts';

/**
 * Registers the command `install` of the group `completion`.
 *
 * @param {Loader<CompletionModule>} load - Loads the completion module.
 *
 * @returns {CommandRoute} The route, with its summary and its help.
 */
function createInstallRoute(load: Loader<CompletionModule>): CommandRoute {
  return {
    kind: 'command',
    summary: COMPLETION_MESSAGES.installSummary,
    help: COMPLETION_MESSAGES.help,
    words: [Object.values(SHELL)],
    run: async (args: readonly string[]): Promise<number> => (await load()).run(args),
  };
}

/**
 * Registers the completion module as the group `completion`, holding its one command, `install`.
 *
 * @param {Loader<CompletionModule>} load - Loads the completion module.
 *
 * @returns {GroupRoute} The group: `completion install`.
 */
export function createCompletionRoute(load: Loader<CompletionModule>): GroupRoute {
  return {
    kind: 'group',
    summary: COMPLETION_MESSAGES.summary,
    children: [{ names: ['install'], load: (): Promise<Route> => Promise.resolve(createInstallRoute(load)) }],
  };
}
