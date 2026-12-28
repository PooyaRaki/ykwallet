import type { AllowedCommand } from '#src/core/apdu/apdu.types.ts';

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

/** Status word 6983: authentication method blocked (the PIN has no tries left). */
export const PIN_BLOCKED_STATUS_WORD = 0x69_83;

/** Status word 6982: security status not satisfied. A YubiKey answers a VERIFY with it when the PIN is wrong. */
export const SECURITY_STATUS_NOT_SATISFIED = 0x69_82;

/** Most GET RESPONSE follow-ups accepted for one command; a hostile card could otherwise chain forever. */
export const MAX_CHAINED_RESPONSES = 8;

/** Most response data bytes accepted for one command across all chained chunks. */
export const MAX_TOTAL_RESPONSE_BYTES = 2048;

/** Largest command data field (Lc) of a short APDU. */
export const MAX_SHORT_COMMAND_DATA_LENGTH = 255;

/** Largest response data field of a short APDU (Le = 00 means 256). */
export const MAX_SHORT_RESPONSE_DATA_LENGTH = 256;

/**
 * The read-only commands: they select the OpenPGP application and read public card state, nothing else. Discovery
 * sends only these; the other lists build on them. Nothing here changes the card, verifies a PIN or signs.
 */
export const READ_COMMANDS: readonly AllowedCommand[] = [
  /** SELECT by AID: only the OpenPGP application (RID D2 76 00 01 24, application 01). */
  { ins: 0xa4, p1: 0x04, p2: 0x00, data: [0xd2, 0x76, 0x00, 0x01, 0x24, 0x01] },
  /** GET DATA: application identifier (AID). */
  { ins: 0xca, p1: 0x00, p2: 0x4f },
  /** GET DATA: PW status bytes. */
  { ins: 0xca, p1: 0x00, p2: 0xc4 },
  /** GET DATA: user interaction flag (touch policy) of the signature key. */
  { ins: 0xca, p1: 0x00, p2: 0xd6 },
  /** GET DATA: user interaction flag (touch policy) of the authentication key. */
  { ins: 0xca, p1: 0x00, p2: 0xd8 },
  /** GET DATA: KDF-DO. */
  { ins: 0xca, p1: 0x00, p2: 0xf9 },
  /** GET DATA: application related data. */
  { ins: 0xca, p1: 0x00, p2: 0x6e },
  /** Yubico GET VERSION (firmware version). */
  { ins: 0xf1, p1: 0x00, p2: 0x00 },
  /** GENERATE ASYMMETRIC KEY PAIR in read-only mode: the signature key's public key (CRT B6 00). */
  { ins: 0x47, p1: 0x81, p2: 0x00, data: [0xb6, 0x00] },
  /** GENERATE ASYMMETRIC KEY PAIR in read-only mode: the authentication key's public key (CRT A4 00). */
  { ins: 0x47, p1: 0x81, p2: 0x00, data: [0xa4, 0x00] },
  /** GET RESPONSE. */
  { ins: 0xc0, p1: 0x00, p2: 0x00 },
];

/**
 * The commands `sign` may send: the read-only list plus VERIFY PW1 and PSO:CDS. Everything else, including key
 * generation, PUT DATA, PIN changes, selecting another application or reading another key, is refused before
 * transmit. The only state-changing entries are VERIFY PW1 and PSO:CDS.
 */
export const SIGN_COMMANDS: readonly AllowedCommand[] = [
  ...READ_COMMANDS,
  /** VERIFY PW1 for signing. */
  { ins: 0x20, p1: 0x00, p2: 0x81 },
  /** PSO: COMPUTE DIGITAL SIGNATURE. */
  { ins: 0x2a, p1: 0x9e, p2: 0x9a },
];

/**
 * The commands a configuration key session may send: the read-only list plus VERIFY PW1 in mode 82 and GET DATA / PUT
 * DATA of private-use DO 0103, which holds the configuration key. It cannot sign, and it writes no other data object.
 */
export const CONFIG_KEY_COMMANDS: readonly AllowedCommand[] = [
  ...READ_COMMANDS,
  /** VERIFY PW1 in mode 82, which unlocks DO 0103. */
  { ins: 0x20, p1: 0x00, p2: 0x82 },
  /** GET DATA: private-use DO 0103 (the configuration key record). */
  { ins: 0xca, p1: 0x01, p2: 0x03 },
  /** PUT DATA: private-use DO 0103 (the configuration key record). */
  { ins: 0xda, p1: 0x01, p2: 0x03 },
];

/**
 * The commands the Bitcoin commands may send: the read-only list plus VERIFY PW1 in mode 82 and INTERNAL AUTHENTICATE
 * (a signature with the authentication key). PSO:CDS, VERIFY PW1 for the signature key and every write are refused
 * before transmit.
 */
export const BITCOIN_SIGN_COMMANDS: readonly AllowedCommand[] = [
  ...READ_COMMANDS,
  /** VERIFY PW1 in mode 82, which authorises INTERNAL AUTHENTICATE. */
  { ins: 0x20, p1: 0x00, p2: 0x82 },
  /** INTERNAL AUTHENTICATE: a signature with the authentication key. */
  { ins: 0x88, p1: 0x00, p2: 0x00 },
];

/**
 * The commands that unblock the user PIN may send: the read-only list plus VERIFY PW3 and RESET RETRY COUNTER. They
 * reach no key, no signature and no data object.
 */
export const PIN_RESET_COMMANDS: readonly AllowedCommand[] = [
  ...READ_COMMANDS,
  /** VERIFY PW3 (admin PIN). */
  { ins: 0x20, p1: 0x00, p2: 0x83 },
  /** RESET RETRY COUNTER with the admin PIN, setting a new PW1. */
  { ins: 0x2c, p1: 0x02, p2: 0x81 },
];

/**
 * The commands `setup` may send: the read-only list plus what it takes to provision the signature and authentication
 * keys, set the PINs and reset a card whose admin PIN is blocked (VERIFY PW1, TERMINATE DF, ACTIVATE FILE). It cannot
 * sign, and it can generate only the signature and authentication keys.
 */
export const SETUP_COMMANDS: readonly AllowedCommand[] = [
  ...READ_COMMANDS,
  /** VERIFY PW3 (admin PIN). */
  { ins: 0x20, p1: 0x00, p2: 0x83 },
  /** PUT DATA: signature key attributes (C1). */
  { ins: 0xda, p1: 0x00, p2: 0xc1 },
  /** PUT DATA: PW status bytes policy (C4). */
  { ins: 0xda, p1: 0x00, p2: 0xc4 },
  /** PUT DATA: signature key fingerprint (C7). */
  { ins: 0xda, p1: 0x00, p2: 0xc7 },
  /** PUT DATA: signature key generation time (CE). */
  { ins: 0xda, p1: 0x00, p2: 0xce },
  /** PUT DATA: user interaction flag (touch policy) of the signature key (D6). */
  { ins: 0xda, p1: 0x00, p2: 0xd6 },
  /** PUT DATA: authentication key attributes (C3). */
  { ins: 0xda, p1: 0x00, p2: 0xc3 },
  /** PUT DATA: authentication key fingerprint (C9). */
  { ins: 0xda, p1: 0x00, p2: 0xc9 },
  /** PUT DATA: authentication key generation time (D0). */
  { ins: 0xda, p1: 0x00, p2: 0xd0 },
  /** PUT DATA: user interaction flag (touch policy) of the authentication key (D8). */
  { ins: 0xda, p1: 0x00, p2: 0xd8 },
  /** PUT DATA: Resetting Code (D3), replaced with a random one. */
  { ins: 0xda, p1: 0x00, p2: 0xd3 },
  /** PUT DATA: KDF-DO (F9). */
  { ins: 0xda, p1: 0x00, p2: 0xf9 },
  /** GENERATE ASYMMETRIC KEY PAIR: generate the signature key (CRT B6 00). */
  { ins: 0x47, p1: 0x80, p2: 0x00, data: [0xb6, 0x00] },
  /** GENERATE ASYMMETRIC KEY PAIR: generate the authentication key (CRT A4 00). */
  { ins: 0x47, p1: 0x80, p2: 0x00, data: [0xa4, 0x00] },
  /** PUT DATA (odd INS): import a private key (DB 3F FF). */
  { ins: 0xdb, p1: 0x3f, p2: 0xff },
  /** CHANGE REFERENCE DATA for PW3 (admin PIN). */
  { ins: 0x24, p1: 0x00, p2: 0x83 },
  /** RESET RETRY COUNTER with the admin PIN, setting a new PW1. */
  { ins: 0x2c, p1: 0x02, p2: 0x81 },
  /** VERIFY PW1, sent only with random data, to block the user PIN before a card reset. */
  { ins: 0x20, p1: 0x00, p2: 0x81 },
  /** TERMINATE DF: the first half of the OpenPGP reset, accepted once the admin PIN is blocked. */
  { ins: 0xe6, p1: 0x00, p2: 0x00 },
  /** ACTIVATE FILE: the second half of the OpenPGP reset, restoring the factory state. */
  { ins: 0x44, p1: 0x00, p2: 0x00 },
];

/** Offsets of the header bytes in an encoded command APDU. */
export const HEADER_OFFSET = { CLA: 0, INS: 1, P1: 2, P2: 3, LC: 4 } as const;

/** Bytes before the command data of a short APDU with data: header and Lc. */
export const DATA_OFFSET: number = HEADER_OFFSET.LC + 1;

/** Length of the Le byte that may follow the command data. */
export const LE_LENGTH = 1;

/** BER-TLV tag and length encoding masks. */
export const BER = {
  /** Set on the first length byte when the long form is used. */
  LONG_FORM: 0x80,
  /** Number of subsequent length bytes in the long form. */
  LENGTH_MASK: 0x7f,
  /** Most subsequent length bytes accepted; OpenPGP never needs more than two (lengths up to 65535). */
  MAX_LENGTH_BYTES: 2,
  /** Tag number bits of the first tag byte; all set (1F) means the tag continues in the next byte. */
  TAG_NUMBER_MASK: 0x1f,
  /** Set on a subsequent tag byte when yet another tag byte follows. */
  MORE_TAG_BYTES: 0x80,
  /** Most tag bytes accepted; OpenPGP tags are one or two bytes (e.g. 5F 52, 7F 74). */
  MAX_TAG_BYTES: 2,
} as const;
