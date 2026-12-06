import { READ_COMMANDS } from '#src/protocol/apdu/apdu.constants.ts';

export const LOWER_CASE_HEX_LETTER = /[a-f]/u;

export const UPPER_CASE_HEX_LETTER = /[A-F]/u;

/** What a prompt written to the screen ends with. */
export const PROMPT_END = ': ';

/** A single signature line on stdout. */
export const signatureLine = /^0x[0-9a-f]{130}\n$/u;

/** Short reader timings for tests. */
export const timing = { timeoutMs: 60, settleMs: 5 } as const;

/** Code points used by display-safety tests. */
export const CODE_POINT = {
  BEL: 0x07,
  TAB: 0x09,
  LF: 0x0a,
  CR: 0x0d,
  ESC: 0x1b,
  DEL: 0x7f,
  CSI: 0x9b,
  NBSP: 0xa0,
  UNASSIGNED: 0x03_78,
  ZERO_WIDTH_SPACE: 0x20_0b,
  LINE_SEPARATOR: 0x20_28,
  PARAGRAPH_SEPARATOR: 0x20_29,
  RIGHT_TO_LEFT_OVERRIDE: 0x20_2e,
  LONE_SURROGATE: 0xd8_00,
  PRIVATE_USE: 0xe0_00,
} as const;

/** Every printable ASCII character (space to tilde). */
export const PRINTABLE_ASCII: readonly string[] = Array.from({ length: 0x7e - 0x20 + 1 }, (_, offset) =>
  String.fromCodePoint(0x20 + offset),
);

/**
 * Headers (CLA INS P1 P2, upper-case hex) of the read-only commands (the shared `READ_COMMANDS`, CLA 00); every other
 * header setup sends writes to the card or checks a PIN.
 */
export const SETUP_READ_HEADERS: readonly string[] = READ_COMMANDS.map(({ ins, p1, p2 }) =>
  Buffer.from([0x00, ins, p1, p2]).toString('hex').toUpperCase(),
);

/** Headers (CLA INS P1 P2, upper-case hex) of the commands setup sends that write to the card or check a PIN. */
export const SETUP_WRITE_HEADER = {
  VERIFY_PW3: '00200083',
  PUT_KDF: '00DA00F9',
  RESET_PW1: '002C0281',
  CHANGE_PW3: '00240083',
  PUT_ATTRIBUTES: '00DA00C1',
  IMPORT: '00DB3FFF',
  GENERATE: '00478000',
  PUT_FINGERPRINT: '00DA00C7',
  PUT_GENERATION_TIME: '00DA00CE',
  PUT_UIF: '00DA00D6',
  PUT_PW_STATUS: '00DA00C4',
} as const;

/** A numbered line of the seed grid, e.g. `1. legal`. */
export const SEED_GRID_LINE = /\b\d+\.\s+[a-z]+/u;

/** Responses (status words) of the fake setup card. */
export const FAKE_CARD_RESPONSE = {
  OK: Buffer.from([0x90, 0x00]),
  SECURITY_NOT_SATISFIED: Buffer.from([0x69, 0x82]),
  PIN_BLOCKED: Buffer.from([0x69, 0x83]),
  WRONG_DATA: Buffer.from([0x6a, 0x80]),
  MEMORY_FAILURE: Buffer.from([0x65, 0x81]),
  NOT_FOUND: Buffer.from([0x6a, 0x88]),
  CONDITIONS_NOT_SATISFIED: Buffer.from([0x69, 0x85]),
  TERMINATED: Buffer.from([0x62, 0x85]),
} as const;

/** Tries a PIN of the fake setup card starts with, and gets back after a correct entry or a reset. */
export const FAKE_PIN_TRIES = 3;
