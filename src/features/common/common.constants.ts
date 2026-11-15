import type { PinReference } from '#src/protocol/openpgp/card.types.ts';
import type { PinTriesCopy } from '#src/features/common/common.types.ts';

/** Refusal when two usable keys report the same serial or address. */
export const DUPLICATE_IDENTITY_MESSAGE =
  'Two connected devices report the same serial or address; refusing (possible counterfeit device)';

/** Refusal when the PW1 retry counter is 0. */
export const PIN_BLOCKED_MESSAGE =
  'The user PIN is blocked; unblock it with the reset code or admin PIN (outside this tool)';

/** Extra prompt before the PIN when only one try is left. */
export const LAST_PIN_TRY_PROMPT =
  'Only 1 PIN try left: a wrong PIN blocks the PIN. Type "yes" to enter the PIN (anything else aborts): ';

/** The only answer to {@link LAST_PIN_TRY_PROMPT} that proceeds to the PIN prompt. */
export const LAST_PIN_TRY_ANSWER = 'yes';

/** The tries check's wording per PIN. */
export const PIN_TRIES_COPY: Readonly<Record<PinReference, PinTriesCopy>> = {
  user: { triesLabel: 'PIN tries left', blockedMessage: PIN_BLOCKED_MESSAGE, lastTryPrompt: LAST_PIN_TRY_PROMPT },
  admin: {
    triesLabel: 'Admin PIN tries left',
    blockedMessage: 'The admin PIN is blocked; the card can only be reset (outside this tool)',
    lastTryPrompt:
      'Only 1 admin PIN try left: a wrong PIN blocks the admin PIN. Type "yes" to enter the PIN (anything else aborts): ',
  },
};
