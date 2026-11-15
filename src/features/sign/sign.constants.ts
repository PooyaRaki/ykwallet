/** Usage line. */
export const USAGE = "Usage: yarn sign '<safe-tx-json>' [--signer 0x<address>] [--i-accept-insecure-card]";

/** Prompt for the user PIN. */
export const PIN_PROMPT = 'YubiKey user PIN: ';

/** Prompt for the explicit confirmation of the transaction. */
export const CONFIRM_PROMPT = 'Type "sign" to sign this transaction with the YubiKey (anything else aborts): ';

/** The only confirmation that proceeds to the PIN prompt. */
export const CONFIRM_ANSWER = 'sign';
