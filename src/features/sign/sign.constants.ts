/** Usage line. */
export const USAGE = "Usage: yarn sign '<safe-tx-json>' [--signer 0x<address>] [--i-accept-old-firmware]";

/** Prompt for the user PIN. */
export const PIN_PROMPT = 'YubiKey user PIN: ';

/** Prompt for the explicit confirmation of the transaction. */
export const CONFIRM_PROMPT = 'Type "sign" to sign this transaction with the YubiKey (anything else aborts): ';

/** The only confirmation that proceeds to the PIN prompt. */
export const CONFIRM_ANSWER = 'sign';

/** Shown in a danger box when `--i-accept-old-firmware` lets a card with EUCLEAK-vulnerable firmware sign. */
export const OLD_FIRMWARE_WARNING =
  '--i-accept-old-firmware given: signing with firmware whose key can be extracted with physical access';

/** Refusal when the card falls short of the signing policy. */
export const POLICY_REFUSAL_MESSAGE = 'The card does not meet the signing policy; refusing to sign';

/** Added to {@link POLICY_REFUSAL_MESSAGE} when old firmware is the only gap. */
export const OLD_FIRMWARE_OVERRIDE_HINT = ' (override with --i-accept-old-firmware)';

/** Shown when the card waits for the touch that approves the signature. */
export const TOUCH_REQUEST = 'Touch your YubiKey…';
