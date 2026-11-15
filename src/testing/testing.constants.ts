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

/** Headers (CLA INS P1 P2) of the read-only commands setup sends; every other header writes to the card. */
export const SETUP_READ_HEADERS: readonly string[] = [
  '00A40400',
  '00CA004F',
  '00F10000',
  '00CA00D6',
  '00CA00C4',
  '00CA00F9',
  '00CA006E',
  '00478100',
];

/** Entropy of a published BIP-39 test vector (Trezor `vectors.json`): 32 bytes of 7F, "legal winner thank year …". */
export const BIP39_VECTOR_ENTROPY: Readonly<Buffer> = Buffer.alloc(32, 0x7f);
