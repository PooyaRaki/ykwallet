import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import type { PinReference } from '#src/core/openpgp/openpgp.types.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import type { PinTriesText, ReaderTiming } from '#src/core/yubikey/yubikey.types.ts';

/** Production reader wait timings: up to 5 s for a YubiKey to appear. */
export const DEFAULT_READER_TIMING: ReaderTiming = { timeoutMs: 5000 };

/** PC/SC reader names matching this are treated as YubiKeys. */
export const READER_NAME_PATTERN = /yubi/iu;

/**
 * What the check of the remaining tries shows, by PIN. The admin PIN is only asked for here once the user PIN is
 * blocked, so when it has no try left either, both are.
 */
export const PIN_TRIES_TEXT: Readonly<Record<PinReference, PinTriesText>> = {
  user: {
    label: YUBIKEY_MESSAGES.pinTriesLabel,
    lastTryPrompt: YUBIKEY_MESSAGES.lastPinTryPrompt,
    blocked: CARD_MESSAGES.pinBlocked,
  },
  admin: {
    label: CARD_MESSAGES.adminTriesLabel,
    lastTryPrompt: YUBIKEY_MESSAGES.lastAdminPinTryPrompt,
    blocked: CARD_MESSAGES.bothPinsBlocked,
  },
};
