// The flow of `ykwallet config api-key`: the key read hidden, then stored. It knows nothing of arguments or stdout.
import { readMaskedInput } from '#src/core/terminal/tty-input.ts';
import type { ConfigModule } from '#src/core/config/config.types.ts';
import type { PromptContext } from '#src/core/terminal/terminal.types.ts';
import { API_KEY_MAX_BYTES } from '#src/modules/config/config.constants.ts';
import { CONFIG_COMMAND_MESSAGES } from '#src/modules/config/config.messages.ts';

/**
 * Reads the API key without echoing it and stores it in the configuration, which checks it and encrypts a plain one
 * first.
 *
 * @param {PromptContext} prompts - The open interactive phase: the key and the card PIN are asked on it.
 * @param {ConfigModule<PromptContext>} config - The configuration.
 *
 * @throws {Error} If the key is malformed or too long, the person does not agree to encrypt, or the card refuses.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function storeTypedApiKey(prompts: PromptContext, config: ConfigModule<PromptContext>): Promise<void> {
  const typed = await readMaskedInput(prompts.io.terminal, prompts.io.stderr, {
    prompt: CONFIG_COMMAND_MESSAGES.apiKeyPrompt,
    label: CONFIG_COMMAND_MESSAGES.apiKeyLabel,
    maxBytes: API_KEY_MAX_BYTES,
  });
  try {
    await config.setApiKey(typed.toString('utf8'), prompts);
  } finally {
    typed.fill(0);
  }
}
