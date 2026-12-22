import type { OptionTypes } from '#src/core/router/router.types.ts';
import type { ConfigCommandsModule } from '#src/modules/config/config.types.ts';

/** The word that reaches the `ykwallet config` group. */
export const CONFIG_GROUP = 'config';

/** The word that reaches each command of the group, after `config`. */
export const CONFIG_COMMAND_NAMES: Readonly<Record<keyof ConfigCommandsModule, string>> = {
  encrypt: 'encrypt',
  decrypt: 'decrypt',
  apiKey: 'api-key',
};

/** The options every `ykwallet config` command declares: none. */
export const CONFIG_OPTIONS: OptionTypes = {};

/** The longest API key accepted, in bytes: well above the Safe API's keys, and the size of the hidden input buffer. */
export const API_KEY_MAX_BYTES = 4096;
