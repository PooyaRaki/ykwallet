import type { Loader } from '#src/shared/async/async.types.ts';
import type { HelpModule } from '#src/modules/help/help.types.ts';
import { HELP_MESSAGES } from '#src/modules/help/help.messages.ts';
import type { CommandRoute } from '#src/core/router/router.types.ts';

/**
 * Registers the help module as the route of the help flags. It has no help text of its own: `--help --help` is refused.
 *
 * @param {Loader<HelpModule>} load - Loads the help module.
 *
 * @returns {CommandRoute} The route reached by `-h` and `--help`, and by `--h`, which no help text lists.
 */
export function createHelpRoute(load: Loader<HelpModule>): CommandRoute {
  return {
    kind: 'command',
    summary: HELP_MESSAGES.summary,
    run: async (args: readonly string[]): Promise<number> => (await load()).run(args),
  };
}
