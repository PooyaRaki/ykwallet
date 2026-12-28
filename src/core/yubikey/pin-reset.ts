// Unblocks the user PIN: the admin PIN is checked first, then a new user PIN is set. Neither PIN is kept.
import { writeLine } from '#src/core/terminal/painter.ts';
import type { CardInfo } from '#src/core/card/card.types.ts';
import { readNewPin } from '#src/core/card/new-pin-entry.ts';
import { retryEntry } from '#src/core/terminal/entry-retry.ts';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { confirmPinTries } from '#src/core/yubikey/pin-tries.ts';
import { readAdminPin } from '#src/core/card/admin-pin-prompt.ts';
import { verifyTypedPin } from '#src/core/card/pin-verification.ts';
import type { PromptIo } from '#src/core/terminal/terminal.types.ts';
import { PIN_RESET_COMMANDS } from '#src/core/apdu/apdu.constants.ts';
import { blockedUserPinMessage } from '#src/core/card/card-policy.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import { resetUserPin, verifyAdminPin } from '#src/core/openpgp/openpgp-admin-commands.ts';
import type { OpenCard, PinTriesText, IdentifiedCard } from '#src/core/yubikey/yubikey.types.ts';

/**
 * Refuses a card whose user PIN cannot or need not be unblocked. A card without PIN hashing is refused as everywhere
 * else: neither PIN crosses USB in plaintext.
 *
 * @param {CardInfo} info - What the card reports about its PIN tries and its KDF.
 *
 * @returns {string | undefined} Why, in one line: the user PIN still has tries, the admin PIN has none, or PIN hashing is
 * off. `undefined` when the user PIN can be unblocked.
 */
export function unblockRefusal(info: CardInfo): string | undefined {
  if (info.pinTriesLeft > 0) {
    return YUBIKEY_MESSAGES.pinNotBlocked;
  }
  const canUnblock = info.adminPinTriesLeft > 0 && info.kdf.kind !== 'none';
  return canUnblock ? undefined : blockedUserPinMessage(info);
}

/**
 * Asks for the admin PIN of a card whose user PIN is blocked and has the card check it: shows the tries left (asking for
 * `yes` on the last one), and asks again after a wrong one while tries are left. The typed PIN is zeroed as soon as the
 * card has checked it; from then on only the card remembers it was right, until it is reset.
 *
 * @param {OpenCard<IdentifiedCard>} card - The session to unlock.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @throws {Error} If the user PIN is not blocked, the admin PIN is or becomes blocked, PIN hashing is off, the entry is
 * aborted, or a card command fails.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function unlockBlockedPin(card: OpenCard<IdentifiedCard>, io: PromptIo): Promise<void> {
  const { info } = card.identity;
  const refusal = unblockRefusal(info);
  if (refusal !== undefined) {
    throw new Error(refusal);
  }
  // The user PIN is blocked already, so once the admin PIN has no try left, both are.
  const text: PinTriesText = {
    label: CARD_MESSAGES.adminTriesLabel,
    lastTryPrompt: YUBIKEY_MESSAGES.lastAdminPinTryPrompt,
    blockedMessage: CARD_MESSAGES.bothPinsBlocked,
  };
  const transmit = card.transmitWith(PIN_RESET_COMMANDS);
  await verifyTypedPin(
    transmit,
    {
      reference: 'admin',
      blockedMessage: text.blockedMessage,
      triesLeft: info.adminPinTriesLeft,
      readPin: async (triesLeft: number): Promise<Buffer> => {
        await confirmPinTries(text, triesLeft, io);
        return await retryEntry(() => readAdminPin(io), io);
      },
      onWrongPin: (): void => writeLine(io.stderr, `${EMOJI.unavailable} ${CARD_MESSAGES.wrongAdminPin}`, 'warning'),
    },
    (adminPin) => verifyAdminPin(transmit, adminPin, info.kdf),
  );
}

/**
 * Asks for a new user PIN, twice, and sets it, which gives the user PIN all its tries back. The keys and the
 * configuration key on the card stay. The typed PIN is zeroed on every path.
 *
 * @param {OpenCard<IdentifiedCard>} card - The session, its admin PIN accepted by {@link unlockBlockedPin}.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @throws {Error} If an entry is refused 3 times, or the card refuses the new PIN.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function replaceUserPin(card: OpenCard<IdentifiedCard>, io: PromptIo): Promise<void> {
  const newPin = await retryEntry(() => readNewPin('user', io), io);
  try {
    await resetUserPin(card.transmitWith(PIN_RESET_COMMANDS), newPin, card.identity.info.kdf);
  } finally {
    newPin.fill(0);
  }
}
