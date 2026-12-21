import type { GroupRoute } from '#src/core/router/router.types.ts';
import { SHELL } from '#src/modules/completion/completion.constants.ts';
import type { CompletionModule } from '#src/modules/completion/completion.types.ts';
import { COMPLETION_MESSAGES } from '#src/modules/completion/completion.messages.ts';

/**
 * Registers the completion module as the group `completion`, holding its one command, `install`.
 *
 * @param {CompletionModule} module - The completion module.
 *
 * @returns {GroupRoute} The group: `completion install`.
 */
export function createCompletionRoute(module: CompletionModule): GroupRoute {
  return {
    kind: 'group',
    names: ['completion'],
    summary: COMPLETION_MESSAGES.summary,
    children: [
      {
        kind: 'command',
        names: ['install'],
        summary: COMPLETION_MESSAGES.installSummary,
        help: COMPLETION_MESSAGES.help,
        words: [Object.values(SHELL)],
        check: module.check,
        run: module.run,
      },
    ],
  };
}
