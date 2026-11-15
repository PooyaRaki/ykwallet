/** Usage line. */
export const USAGE = "Usage: yarn sign '<safe-tx-json>' [--signer 0x<address>] [--i-accept-insecure-card]";

/** Prompt for the user PIN. */
export const PIN_PROMPT = 'YubiKey user PIN: ';

/** Prompt for the explicit confirmation of the transaction. */
export const CONFIRM_PROMPT = 'Type "sign" to sign this transaction with the YubiKey (anything else aborts): ';

/** The only confirmation that proceeds to the PIN prompt. */
export const CONFIRM_ANSWER = 'sign';

/** Shown in a danger box when `--i-accept-insecure-card` lets a card that violates the policy sign. */
export const INSECURE_CARD_WARNING =
  '--i-accept-insecure-card given: signing with a card that violates the signing policy';

/** Shown when the card waits for the touch that approves the signature. */
export const TOUCH_REQUEST = 'Touch your YubiKey…';
