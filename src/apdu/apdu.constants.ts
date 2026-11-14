/** APDU class byte (ISO 7816 interindustry, no secure messaging). */
export const CLA = 0x00;

/** Le byte requesting the maximum short response length (256 bytes). */
export const LE_MAX = 0x00;

/** Instruction byte of GET RESPONSE. */
export const INS_GET_RESPONSE = 0xc0;

/** P1/P2 of GET RESPONSE. */
export const GET_RESPONSE_PARAMS = [0x00, 0x00] as const;

/** Length of the trailing status word in every response. */
export const STATUS_WORD_LENGTH = 2;

/** ISO 7816 status word bytes. */
export const SW = {
  /** SW1 of 9000 (success). */
  OK_SW1: 0x90,
  /** SW2 of 9000 (success). */
  OK_SW2: 0x00,
  /** SW1 of 61xx: xx more response bytes available via GET RESPONSE. */
  MORE_DATA: 0x61,
  /** SW1 of 63Cx: verification failed, x tries left. */
  VERIFY_FAILED: 0x63,
  /** High nibble of SW2 in 63Cx. */
  RETRY_COUNTER_TAG: 0xc0,
  /** Mask selecting the high nibble of SW2. */
  HIGH_NIBBLE: 0xf0,
  /** Mask selecting the retry count from SW2 in 63Cx. */
  LOW_NIBBLE: 0x0f,
} as const;

/** Largest value of a single byte. */
export const BYTE_MAX = 0xff;

/** Most GET RESPONSE follow-ups accepted for one command; a hostile card could otherwise chain forever. */
export const MAX_CHAINED_RESPONSES = 8;

/** Most response data bytes accepted for one command across all chained chunks. */
export const MAX_TOTAL_RESPONSE_BYTES = 2048;

/** Largest command data field (Lc) of a short APDU. */
export const MAX_SHORT_COMMAND_DATA_LENGTH = 255;

/** Largest response data field of a short APDU (Le = 00 means 256). */
export const MAX_SHORT_RESPONSE_DATA_LENGTH = 256;
