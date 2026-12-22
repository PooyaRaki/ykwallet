import type { GroupRoute, CommandRoute } from '#src/core/router/router.types.ts';
import { CONFIG_COMMAND_MESSAGES } from '#src/modules/config/config.messages.ts';
import { CONFIG_GROUP, CONFIG_COMMAND_NAMES } from '#src/modules/config/config.constants.ts';
import type { ConfigCommand, ConfigCommandsModule } from '#src/modules/config/config.types.ts';

/**
 * Registers one `ykwallet config` command as a route.
 *
 * @param {ConfigCommand} command - The command.
 * @param {string} name - Its word after `config`.
 * @param {{ summary: string; help: string }} text - Its one-line summary and its help.
 *
 * @returns {CommandRoute} The route.
 */
function commandRoute(command: ConfigCommand, name: string, text: { summary: string; help: string }): CommandRoute {
  return { kind: 'command', names: [name], ...text, check: command.check, run: command.run };
}

/**
 * Registers the `ykwallet config` module as the group `config`, holding its three commands. They run in either mode.
 *
 * @param {ConfigCommandsModule} module - The `config` module.
 *
 * @returns {GroupRoute} The group: `config encrypt`, `config decrypt` and `config api-key`.
 */
export function createConfigRoute(module: ConfigCommandsModule): GroupRoute {
  const text = CONFIG_COMMAND_MESSAGES;
  return {
    kind: 'group',
    names: [CONFIG_GROUP],
    summary: text.summary,
    children: [
      commandRoute(module.encrypt, CONFIG_COMMAND_NAMES.encrypt, {
        summary: text.encryptSummary,
        help: text.encryptHelp,
      }),
      commandRoute(module.decrypt, CONFIG_COMMAND_NAMES.decrypt, {
        summary: text.decryptSummary,
        help: text.decryptHelp,
      }),
      commandRoute(module.apiKey, CONFIG_COMMAND_NAMES.apiKey, { summary: text.apiKeySummary, help: text.apiKeyHelp }),
    ],
  };
}
