/** secp256k1 curve order, used to normalise signatures to low-s. */
export const SECP256K1_N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;

/** Upper bound (inclusive) for a low-s signature scalar. */
export const SECP256K1_HALF_N: bigint = SECP256K1_N >> 1n;

/** Size in bytes of a hash and of each signature scalar (r, s). */
export const SCALAR_BYTES = 32;

/** The hex digits of a 32-byte hash, after the `0x` prefix. */
export const HASH32_DIGITS_PATTERN = /^[0-9a-fA-F]{64}$/u;

/** Size in bytes of the raw r‖s signature returned by the card. */
export const RAW_SIGNATURE_BYTES: number = SCALAR_BYTES * 2;

/** Ethereum `v` values (27, 28) tried when recovering the signer. */
export const RECOVERY_IDS = ['1b', '1c'] as const;
