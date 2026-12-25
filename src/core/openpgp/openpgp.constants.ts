import { sha256, sha512 } from '@noble/hashes/sha2.js';
import type { KeySlot, KeySlotTags, TouchPolicy, KdfParameters } from '#src/core/openpgp/openpgp.types.ts';

/** OpenPGP card application identifier. */
export const OPENPGP_AID = Buffer.from('D27600012401', 'hex');

/** Private-use data object 0103 (read and written after VERIFY PW1 mode 82): the configuration key record. */
export const CONFIG_KEY_DO_TAG = 0x01_03;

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
  INTERNAL_AUTHENTICATE: 0x88,
} as const;

/** P1/P2 parameters for the OpenPGP commands this tool sends. */
export const OPENPGP_PARAMS = {
  SELECT_BY_AID: [0x04, 0x00],
  READ_PUBLIC_KEY: [0x81, 0x00],
  GENERATE_KEY: [0x80, 0x00],
  VERIFY_PW1_SIGN: [0x00, 0x81],
  VERIFY_PW1_OTHER: [0x00, 0x82],
  CONFIG_KEY_DO: [0x01, 0x03],
  INTERNAL_AUTHENTICATE: [0x00, 0x00],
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

/** Start of the extended header list of a key import (card spec 3.4 §4.4.3.12): the `4D` tag and its length. */
export const KEY_IMPORT_HEADER_START = Buffer.from([0x4d, 0x2a]);

/**
 * End of the extended header list of a key import, after the slot's CRT: `7F48` private key template with one 32-byte
 * entry (`92 20`), then `5F48 20`, the tag and length of the key bytes.
 */
export const KEY_IMPORT_HEADER_END = Buffer.from([0x7f, 0x48, 0x02, 0x92, 0x20, 0x5f, 0x48, 0x20]);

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

/** Tags of the data objects read with GET DATA. */
export const DATA_OBJECT_TAG = {
  /** Application identifier. */
  AID: 0x4f,
  /** Application related data: holds the discretionary data objects. */
  APPLICATION_RELATED: 0x6e,
  /** Discretionary data objects, inside the application related data. */
  DISCRETIONARY: 0x73,
  /** Fingerprints of the signature, decryption and authentication keys, inside the discretionary data objects. */
  FINGERPRINTS: 0xc5,
  /** PW status bytes. */
  PW_STATUS: 0xc4,
  /** User interaction flag (touch policy) of the signature key. */
  UIF_SIGNATURE: 0xd6,
  /** Resetting Code: whoever knows it can set a new user PIN without the admin PIN. */
  RESETTING_CODE: 0xd3,
  /** KDF-DO. */
  KDF: 0xf9,
  /** Algorithm attributes of the signature key. */
  SIGNATURE_ATTRIBUTES: 0xc1,
  /** Fingerprint of the signature key. */
  SIGNATURE_FINGERPRINT: 0xc7,
  /** Generation time of the signature key. */
  SIGNATURE_GENERATION_TIME: 0xce,
  /** User interaction flag (touch policy) of the authentication key. */
  UIF_AUTHENTICATION: 0xd8,
  /** Algorithm attributes of the authentication key. */
  AUTHENTICATION_ATTRIBUTES: 0xc3,
  /** Fingerprint of the authentication key. */
  AUTHENTICATION_FINGERPRINT: 0xc9,
  /** Generation time of the authentication key. */
  AUTHENTICATION_GENERATION_TIME: 0xd0,
} as const;

/** The key slots ykwallet uses: the signature slot holds the Ethereum key, the authentication slot the Bitcoin key. */
export const KEY_SLOT: Readonly<Record<KeySlot, KeySlotTags>> = {
  signature: {
    crt: Buffer.from([0xb6, 0x00]),
    attributes: DATA_OBJECT_TAG.SIGNATURE_ATTRIBUTES,
    fingerprint: DATA_OBJECT_TAG.SIGNATURE_FINGERPRINT,
    generationTime: DATA_OBJECT_TAG.SIGNATURE_GENERATION_TIME,
    uif: DATA_OBJECT_TAG.UIF_SIGNATURE,
    fingerprintOffset: 0,
  },
  authentication: {
    crt: Buffer.from([0xa4, 0x00]),
    attributes: DATA_OBJECT_TAG.AUTHENTICATION_ATTRIBUTES,
    fingerprint: DATA_OBJECT_TAG.AUTHENTICATION_FINGERPRINT,
    generationTime: DATA_OBJECT_TAG.AUTHENTICATION_GENERATION_TIME,
    uif: DATA_OBJECT_TAG.UIF_AUTHENTICATION,
    fingerprintOffset: 40,
  },
};

/** Length in bytes of the full OpenPGP card AID. */
export const AID_LENGTH = 16;

/** Offset of the 4-byte serial number inside the AID. */
export const AID_SERIAL_OFFSET = 10;

/** Length in bytes of the serial number inside the AID. */
export const AID_SERIAL_LENGTH = 4;

/** Touch policies indexed by the first byte of the UIF data object. */
export const TOUCH_POLICY_BY_UIF: readonly TouchPolicy[] = ['off', 'on', 'fixed', 'cached', 'cached-fixed'];

/** Layout of the PW status bytes (DO C4). */
export const PW_STATUS_LAYOUT = {
  /** Size of the structure. */
  LENGTH: 7,
  /** PW1 validity: one or several PSO:CDS per VERIFY. */
  PW1_VALIDITY_INDEX: 0,
  /** Remaining tries of PW1 (the user PIN). */
  PW1_RETRIES_INDEX: 4,
  /** Remaining tries of the Resetting Code; 0 when there is none. */
  RESETTING_CODE_RETRIES_INDEX: 5,
  /** Remaining tries of PW3 (the admin PIN). */
  PW3_RETRIES_INDEX: 6,
} as const;

/** Random bytes of the Resetting Code setup writes: as many as a SHA-256 PIN hash. */
export const RESETTING_CODE_BYTES = 32;

/** First PW status byte values. */
export const PW1_VALIDITY = {
  /** PW1 is valid for one PSO:CDS only. */
  ONCE: 0x00,
  /** PW1 stays valid for several PSO:CDS. */
  MULTIPLE: 0x01,
} as const;

/** Tags inside the KDF-DO. */
export const KDF_TAG = {
  ALGORITHM: 0x81,
  HASH_ALGORITHM: 0x82,
  ITERATION_COUNT: 0x83,
  PW1_SALT: 0x84,
  RESETTING_CODE_SALT: 0x85,
  PW3_SALT: 0x86,
  PW1_INITIAL_HASH: 0x87,
  PW3_INITIAL_HASH: 0x88,
} as const;

/**
 * Every tag a KDF-DO may contain (OpenPGP card 3.4, section 4.3.2): all of `KDF_TAG`, 81–88, including the salts of
 * the resetting code (85) and PW3 (86) and the initial PW1/PW3 hashes (87, 88). ykman and GnuPG write all of them, so a KDF-DO
 * restricted to 81–84 would refuse every real KDF-enabled card. Any other tag is refused.
 */
export const KDF_DO_TAGS: ReadonlySet<number> = new Set(Object.values(KDF_TAG));

/** KDF algorithm identifiers (KDF-DO tag 81). */
export const KDF_ALGORITHM = {
  NONE: 0x00,
  ITERATED_SALTED_S2K: 0x03,
} as const;

/** KDF hash algorithm identifiers (KDF-DO tag 82, OpenPGP hash algorithm ids). */
export const KDF_HASH_ID = {
  SHA256: 0x08,
  SHA512: 0x0a,
} as const;

/** Iteration count (octets hashed) of the KDF that setup writes: 0x780000, ykman's default. */
export const KDF_SETUP_ITERATION_COUNT = 0x78_00_00;

/** Length in bytes of the KDF iteration count (big-endian). */
export const KDF_ITERATION_COUNT_LENGTH = 4;

/** Most octets the S2K may hash (256 MiB); a larger count from the card is refused before hashing starts. */
export const MAX_KDF_ITERATION_OCTETS = 2 ** 28;

/** Length in bytes of one key fingerprint (SHA-1 sized). */
export const FINGERPRINT_LENGTH = 20;

/** Length in bytes of the fingerprints data object (signature, decryption, authentication). */
export const FINGERPRINTS_LENGTH: number = 3 * FINGERPRINT_LENGTH;

/** Length in bytes of the KDF salt. */
export const KDF_SALT_LENGTH = 8;

/** Size of the repeated `salt ‖ PIN` block fed to the hash per update during S2K. */
export const S2K_BLOCK_BYTES = 65_536;

/** Status words meaning "data object absent / not supported" (6A88, 6A82, 6B00, 6D00). */
export const ABSENT_STATUS_WORDS: readonly number[] = [0x6a_88, 0x6a_82, 0x6b_00, 0x6d_00];

/** KDF parameters of a card without KDF. */
export const KDF_NONE: KdfParameters = { kind: 'none' };

/** Hash constructors for the supported KDF hash algorithms. */
export const HASHES = { sha256, sha512 } as const;
