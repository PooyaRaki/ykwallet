import type { HelpModule } from '#src/modules/help/help.types.ts';
import { HELP_MESSAGES } from '#src/modules/help/help.messages.ts';
import type { CommandRoute } from '#src/core/router/router.types.ts';

/**
 * Registers the help module as the route of the help flags. It has no help text of its own: `--help --help` is refused.
 *
 * @param {HelpModule} help - The help module.
 *
 * @returns {CommandRoute} The route reached by `-h` and `--help`, and by `--h`, which no help text lists.
 */
export function createHelpRoute(help: HelpModule): CommandRoute {
  return {
    kind: 'command',
    names: ['-h', '--help'],
    aliases: ['--h'],
    summary: HELP_MESSAGES.summary,
    check: help.check,
    run: help.run,
  };
}
