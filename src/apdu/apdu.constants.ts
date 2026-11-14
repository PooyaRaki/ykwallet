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

/**
 * The only command headers (INS, P1, P2) this tool may ever send; CLA is always `CLA`.
 * Everything else, including key generation, PUT DATA and PIN changes, is refused before transmit.
 * The only state-changing entries are VERIFY PW1 and PSO:CDS.
 */
export const ALLOWED_COMMAND_HEADERS: readonly (readonly [ins: number, p1: number, p2: number])[] = [
  /** SELECT by AID. */
  [0xa4, 0x04, 0x00],
  /** GET DATA: application identifier (AID). */
  [0xca, 0x00, 0x4f],
  /** GET DATA: PW status bytes. */
  [0xca, 0x00, 0xc4],
  /** GET DATA: user interaction flag (touch policy) of the signature key. */
  [0xca, 0x00, 0xd6],
  /** GET DATA: KDF-DO. */
  [0xca, 0x00, 0xf9],
  /** Yubico GET VERSION (firmware version). */
  [0xf1, 0x00, 0x00],
  /** GENERATE ASYMMETRIC KEY PAIR in read-only mode: read the signature public key. */
  [0x47, 0x81, 0x00],
  /** VERIFY PW1 for signing. */
  [0x20, 0x00, 0x81],
  /** PSO: COMPUTE DIGITAL SIGNATURE. */
  [0x2a, 0x9e, 0x9a],
  /** GET RESPONSE. */
  [0xc0, 0x00, 0x00],
];
