import type { Hex } from 'viem';
import { signWithCard } from '#src/core/card/card-signer.ts';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import type { PromptIo } from '#src/core/terminal/terminal.types.ts';
import { writeLine, painterFor } from '#src/core/terminal/painter.ts';
import { PW1_MAX_LENGTH } from '#src/core/openpgp/openpgp.constants.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import type { PinSigningRequest } from '#src/core/yubikey/yubikey.types.ts';
import { readMaskedInput, readVisibleLine } from '#src/core/terminal/tty-input.ts';

/**
 * Runs right before the PIN prompt: prints the remaining PIN tries and, on the last try, requires the user to type
 * `yes` first, so a mistyped PIN does not block the card unnoticed. A blocked PIN is refused earlier, by the card
 * policy gate; it is refused here too, as a second line of defence.
 *
 * @param {number} triesLeft - Tries the card reports as remaining for the PIN.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @throws {Error} If the PIN is blocked, or on the last try if the answer is not `yes`.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function confirmPinTries(triesLeft: number, io: PromptIo): Promise<void> {
  const line = `${EMOJI.tries} ${YUBIKEY_MESSAGES.pinTriesLabel}: ${triesLeft}`;
  io.stderr.write(`${triesLeft > 1 ? line : painterFor(io.stderr)(line, 'danger')}\n`);
  if (triesLeft === 0) {
    throw new Error(CARD_MESSAGES.pinBlocked);
  }
  if (triesLeft > 1) {
    return;
  }
  const answer = await readVisibleLine(io.terminal, io.stderr, {
    prompt: YUBIKEY_MESSAGES.lastPinTryPrompt,
    label: YUBIKEY_MESSAGES.lastPinTryLabel,
    validAnswers: [YUBIKEY_MESSAGES.lastPinTryAnswer],
  });
  if (answer !== YUBIKEY_MESSAGES.lastPinTryAnswer) {
    throw new Error(YUBIKEY_MESSAGES.pinEntryAborted);
  }
}

/**
 * Signs a hash with the verified card: shows the PIN tries left (asking for `yes` on the last one), reads the user PIN
 * masked and has the card verify it, announces the touch, and checks the signature recovers to the card's address.
 *
 * @param {PinSigningRequest} request - The session, the verified identity, the hash and the prompt streams.
 *
 * @returns {Promise<Hex>} The 65-byte signature.
 * @throws {Error} If the PIN is blocked or refused, a card command fails, or the signature does not recover to the
 * address.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function signWithPin(request: PinSigningRequest): Promise<Hex> {
  const { transmit, identity, hash, io } = request;
  return await signWithCard({
    transmit,
    hash,
    signer: identity.address,
    kdf: identity.info.kdf,
    readPin: async (): Promise<Buffer> => {
      await confirmPinTries(identity.info.pinTriesLeft, io);
      return await readMaskedInput(io.terminal, io.stderr, {
        prompt: YUBIKEY_MESSAGES.pinPrompt,
        label: YUBIKEY_MESSAGES.pinLabel,
        maxBytes: PW1_MAX_LENGTH,
      });
    },
    onAwaitingTouch: (): void => writeLine(io.stderr, `${EMOJI.touch} ${YUBIKEY_MESSAGES.touchRequest}`, 'prompt'),
  });
}
