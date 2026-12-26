// The flow of `ykwallet config api-key`: the key read hidden, then stored. It knows nothing of arguments or stdout.
import type { CardAccess } from '#src/core/guard/guard.types.ts';
import { readMaskedInput } from '#src/core/terminal/tty-input.ts';
import type { ConfigModule } from '#src/core/config/config.types.ts';
import { API_KEY_MAX_BYTES } from '#src/modules/config/config.constants.ts';
import { CONFIG_COMMAND_MESSAGES } from '#src/modules/config/config.messages.ts';

/**
 * Reads the API key without echoing it and stores it in the encrypted configuration, which checks it.
 *
 * @param {CardAccess} access - The unlocked YubiKey, whose configuration is changed, and the terminal.
 * @param {ConfigModule} config - The configuration.
 *
 * @throws {Error} If the key is malformed or too long, the configuration file is plain, or the card refuses.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function storeTypedApiKey(access: CardAccess, config: ConfigModule): Promise<void> {
  const { io, configSlot } = access;
  const typed = await readMaskedInput(io.terminal, io.stderr, {
    prompt: CONFIG_COMMAND_MESSAGES.apiKeyPrompt,
    label: CONFIG_COMMAND_MESSAGES.apiKeyLabel,
    maxBytes: API_KEY_MAX_BYTES,
  });
  try {
    await config.setApiKey(typed.toString('utf8'), configSlot);
  } finally {
    typed.fill(0);
  }
}
