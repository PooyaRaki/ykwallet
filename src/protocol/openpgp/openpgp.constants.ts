/** OpenPGP card application identifier. */
export const OPENPGP_AID = Buffer.from('D27600012401', 'hex');

/** APDU instruction bytes used with the OpenPGP application. */
export const OPENPGP_INS = {
  SELECT: 0xa4,
  VERIFY: 0x20,
  GENERATE_ASYMMETRIC_KEY_PAIR: 0x47,
  PERFORM_SECURITY_OPERATION: 0x2a,
  GET_DATA: 0xca,
  PUT_DATA: 0xda,
  PUT_DATA_ODD: 0xdb,
  CHANGE_REFERENCE_DATA: 0x24,
  RESET_RETRY_COUNTER: 0x2c,
  TERMINATE_DF: 0xe6,
  ACTIVATE_FILE: 0x44,
} as const;

/** P1/P2 parameters for the OpenPGP commands this tool sends. */
export const OPENPGP_PARAMS = {
  SELECT_BY_AID: [0x04, 0x00],
  READ_PUBLIC_KEY: [0x81, 0x00],
  GENERATE_KEY: [0x80, 0x00],
  VERIFY_PW1_SIGN: [0x00, 0x81],
  COMPUTE_DIGITAL_SIGNATURE: [0x9e, 0x9a],
  VERIFY_PW3: [0x00, 0x83],
  PUT_DATA_KEY_IMPORT: [0x3f, 0xff],
  CHANGE_PW3: [0x00, 0x83],
  RESET_PW1: [0x02, 0x81],
  RESET_APPLICATION: [0x00, 0x00],
} as const;

/** Length in bytes of the random data a deliberately wrong VERIFY sends: a valid length for both PW1 and PW3. */
export const WRONG_PIN_LENGTH = 8;

/** P1 of GET DATA for a simple data object (P2 carries the tag). */
export const GET_DATA_P1 = 0x00;

/** P1 of PUT DATA for a simple data object (P2 carries the tag). */
export const PUT_DATA_P1 = 0x00;

/** Control reference template for the signature key slot. */
export const SIGNATURE_KEY_CRT = Buffer.from([0xb6, 0x00]);

/** BER-TLV tags in the OpenPGP public key response. */
export const PUBLIC_KEY_TAG = {
  /** Two-byte tag 7F49: public key template. */
  TEMPLATE: [0x7f, 0x49],
  /** Tag 86: EC public key point. */
  EC_POINT: 0x86,
} as const;

/** Minimum length of the OpenPGP user PIN (PW1), in bytes. */
export const PW1_MIN_LENGTH = 6;

/** Maximum length of the OpenPGP user PIN (PW1), in bytes. */
export const PW1_MAX_LENGTH = 127;

/** Minimum length of the OpenPGP admin PIN (PW3), in bytes. */
export const PW3_MIN_LENGTH = 8;

/** Maximum length of the OpenPGP admin PIN (PW3), in bytes. */
export const PW3_MAX_LENGTH = 127;

/** The user PIN of a freshly reset card. */
export const DEFAULT_USER_PIN = '123456';

/** The admin PIN of a freshly reset card. */
export const DEFAULT_ADMIN_PIN = '12345678';

/** Size in bytes of an uncompressed secp256k1 point (`04 ‖ x ‖ y`). */
export const UNCOMPRESSED_POINT_BYTES = 65;

/** Leading byte of an uncompressed EC point. */
export const UNCOMPRESSED_POINT_PREFIX = 0x04;

/** Algorithm attributes of the secp256k1 key: ECDSA (`13`) with OID 1.3.132.0.10. */
export const SECP256K1_ATTRIBUTES = Buffer.from('132B8104000A', 'hex');

/** Size in bytes of a secp256k1 private key. */
export const SECP256K1_KEY_BYTES = 32;

/**
 * Extended header list that precedes the private key in PUT DATA (card spec 3.4 §4.4.3.12): `4D` template for the
 * signature slot (`B6 00`), `7F48` private key template with one 32-byte entry (`92 20`), then `5F48 20`, the tag and
 * length of the key bytes.
 */
export const KEY_IMPORT_HEADER = Buffer.from([0x4d, 0x2a, 0xb6, 0x00, 0x7f, 0x48, 0x02, 0x92, 0x20, 0x5f, 0x48, 0x20]);

/** Version byte of an OpenPGP v4 public key packet. */
export const PGP_V4_VERSION = 0x04;

/** OpenPGP public key algorithm id for ECDSA. */
export const PGP_ALGORITHM_ECDSA = 0x13;

/** OpenPGP curve OID (1.3.132.0.10) as the packet stores it: a length byte, then the OID bytes. */
export const SECP256K1_PGP_OID = Buffer.from('052B8104000A', 'hex');

/** OpenPGP MPI bit count of an uncompressed secp256k1 point: 1 + 64 * 8 = 515 bits (`02 03`). */
export const POINT_MPI_BIT_COUNT = Buffer.from([0x02, 0x03]);

/** Prefix byte of an old-format public key packet that fingerprints hash (`99`, then a 2-byte length). */
export const FINGERPRINT_PREFIX = 0x99;

/** Largest value of the unsigned 32-bit key creation time. */
export const MAX_UINT32 = 0xff_ff_ff_ff;

/** Length in bytes of an OpenPGP key creation time (big-endian Unix seconds). */
export const CREATION_TIME_LENGTH = 4;
