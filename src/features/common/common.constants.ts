/** Refusal when two usable keys report the same serial or address. */
export const DUPLICATE_IDENTITY_MESSAGE =
  'Two connected devices report the same serial or address; refusing (possible counterfeit device)';

/** Refusal when the PW1 retry counter is 0 and the admin PIN still works. */
export const PIN_BLOCKED_MESSAGE =
  'The user PIN is blocked; unblock it with the admin PIN: gpg --card-edit, then admin, passwd and option 2';

/** Refusal by `yarn sign` when the PW3 retry counter is 0: it may mean someone tried to guess the admin PIN. */
export const ADMIN_PIN_BLOCKED_MESSAGE =
  'The admin PIN is blocked, so someone may have tried to guess it; the card can only be wiped: run yarn setup, ' +
  'which offers to wipe it';

/** Refusal when the PW1 and PW3 retry counters are both 0: only a wipe makes the card usable again. */
export const BOTH_PINS_BLOCKED_MESSAGE =
  'The user and admin PINs are both blocked; the card can only be wiped: run yarn setup, which offers to wipe it';

/** Extra prompt before the PIN when only one try is left. */
export const LAST_PIN_TRY_PROMPT =
  'Only 1 PIN try left: a wrong PIN blocks the PIN. Type "yes" to enter the PIN (anything else aborts): ';

/** The only answer to {@link LAST_PIN_TRY_PROMPT} that proceeds to the PIN prompt. */
export const LAST_PIN_TRY_ANSWER = 'yes';

/** Label of the user PIN tries line (a colon and the number follow). */
export const PIN_TRIES_LABEL = 'PIN tries left';
