/** OpenPGP card application identifier. */
export const OPENPGP_AID = Buffer.from('D27600012401', 'hex');

/** APDU instruction bytes used with the OpenPGP application. */
export const OPENPGP_INS = {
  SELECT: 0xa4,
  VERIFY: 0x20,
  GENERATE_ASYMMETRIC_KEY_PAIR: 0x47,
  PERFORM_SECURITY_OPERATION: 0x2a,
  GET_DATA: 0xca,
  /** Yubico vendor command returning the firmware version. */
  GET_VERSION: 0xf1,
} as const;

/** P1/P2 parameters for the OpenPGP commands this tool sends. */
export const OPENPGP_PARAMS = {
  SELECT_BY_AID: [0x04, 0x00],
  READ_PUBLIC_KEY: [0x81, 0x00],
  VERIFY_PW1_SIGN: [0x00, 0x81],
  COMPUTE_DIGITAL_SIGNATURE: [0x9e, 0x9a],
  GET_VERSION: [0x00, 0x00],
} as const;

/** P1 of GET DATA for a simple data object (P2 carries the tag). */
export const GET_DATA_P1 = 0x00;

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

/** Size in bytes of an uncompressed secp256k1 point (`04 ‖ x ‖ y`). */
export const UNCOMPRESSED_POINT_BYTES = 65;

/** Leading byte of an uncompressed EC point. */
export const UNCOMPRESSED_POINT_PREFIX = 0x04;
