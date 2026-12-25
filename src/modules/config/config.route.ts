import type { GroupRoute } from '#src/core/router/router.types.ts';
import type { ConfigCommandsModule } from '#src/modules/config/config.types.ts';
import { CONFIG_COMMAND_MESSAGES } from '#src/modules/config/config.messages.ts';
import { CONFIG_GROUP, CONFIG_COMMAND_NAMES } from '#src/modules/config/config.constants.ts';

/**
 * Registers the `ykwallet config` module as the group `config`, holding its one command. It runs in either mode.
 *
 * @param {ConfigCommandsModule} module - The `config` module.
 *
 * @returns {GroupRoute} The group: `config api-key`.
 */
export function createConfigRoute(module: ConfigCommandsModule): GroupRoute {
  const text = CONFIG_COMMAND_MESSAGES;
  return {
    kind: 'group',
    names: [CONFIG_GROUP],
    summary: text.summary,
    children: [
      {
        kind: 'command',
        names: [CONFIG_COMMAND_NAMES.apiKey],
        summary: text.apiKeySummary,
        help: text.apiKeyHelp,
        check: module.apiKey.check,
        run: module.apiKey.run,
      },
    ],
  };
}
