// The flow of `ykwallet config api-key`: the key read hidden, then stored. It knows nothing of arguments or stdout.
import type { Wallet } from '#src/core/wallet/wallet.types.ts';
import { readMaskedInput } from '#src/core/terminal/tty-input.ts';
import { API_KEY_MAX_BYTES } from '#src/modules/config/config.constants.ts';
import { CONFIG_COMMAND_MESSAGES } from '#src/modules/config/config.messages.ts';

/**
 * Reads the API key without echoing it and stores it in the wallet's settings, which check it.
 *
 * @param {Wallet} wallet - The wallet whose settings are changed.
 *
 * @throws {Error} If the key is malformed or too long, or cannot be stored.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function storeTypedApiKey(wallet: Wallet): Promise<void> {
  const { io, settings } = wallet;
  const typed = await readMaskedInput(io.terminal, io.stderr, {
    prompt: CONFIG_COMMAND_MESSAGES.apiKeyPrompt,
    label: CONFIG_COMMAND_MESSAGES.apiKeyLabel,
    maxBytes: API_KEY_MAX_BYTES,
  });
  try {
    await settings.setApiKey(typed.toString('utf8'));
  } finally {
    typed.fill(0);
  }
}
