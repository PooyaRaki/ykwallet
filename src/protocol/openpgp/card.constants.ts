import { sha256, sha512 } from '@noble/hashes/sha2.js';
import type { TouchPolicy, KdfParameters } from '#src/protocol/openpgp/card.types.ts';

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
  /** KDF-DO. */
  KDF: 0xf9,
  /** Algorithm attributes of the signature key. */
  SIGNATURE_ATTRIBUTES: 0xc1,
  /** Fingerprint of the signature key. */
  SIGNATURE_FINGERPRINT: 0xc7,
  /** Generation time of the signature key. */
  SIGNATURE_GENERATION_TIME: 0xce,
} as const;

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
  /** Remaining tries of PW3 (the admin PIN). */
  PW3_RETRIES_INDEX: 6,
} as const;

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
