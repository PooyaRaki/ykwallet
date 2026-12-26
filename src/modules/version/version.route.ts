import type { Loader } from '#src/shared/async/async.types.ts';
import type { CommandRoute } from '#src/core/router/router.types.ts';
import type { VersionModule } from '#src/modules/version/version.types.ts';
import { VERSION_MESSAGES } from '#src/modules/version/version.messages.ts';

/**
 * Registers the version module as the route of the version flags.
 *
 * @param {Loader<VersionModule>} load - Loads the version module.
 *
 * @returns {CommandRoute} The route reached by `-v` and `--version`.
 */
export function createVersionRoute(load: Loader<VersionModule>): CommandRoute {
  return {
    kind: 'command',
    summary: VERSION_MESSAGES.summary,
    help: VERSION_MESSAGES.help,
    run: async (args: readonly string[]): Promise<number> => (await load()).run(args),
  };
}
