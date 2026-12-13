import type { CommandRoute } from '#src/core/router/router.types.ts';
import type { VersionModule } from '#src/modules/version/version.types.ts';
import { VERSION_MESSAGES } from '#src/modules/version/version.messages.ts';

/**
 * Registers the version module as the route of the version flags.
 *
 * @param {VersionModule} version - The version module.
 *
 * @returns {CommandRoute} The route reached by `-V` and `--version`.
 */
export function createVersionRoute(version: VersionModule): CommandRoute {
  return {
    kind: 'command',
    names: ['-V', '--version'],
    summary: VERSION_MESSAGES.summary,
    help: VERSION_MESSAGES.help,
    check: version.check,
    run: version.run,
  };
}
