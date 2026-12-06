/** Added to a BIP-32 child index to make it hardened (written `'` in a path). */
export const HARDENED_OFFSET = 0x80_00_00_00;

/** BIP-44 path of the Ethereum signing key, `m/44'/60'/0'/0/0` (first account, first address), as child indices. */
export const DERIVATION_PATH: readonly number[] = [44 + HARDENED_OFFSET, 60 + HARDENED_OFFSET, HARDENED_OFFSET, 0, 0];

/** HMAC key that turns a BIP-39 seed into the BIP-32 master key. */
export const BIP32_MASTER_HMAC_KEY = 'Bitcoin seed';

/** Bytes of a BIP-32 private key, and of its chain code. */
export const BIP32_KEY_BYTES = 32;

/** Byte that starts the data of a hardened child derivation, in front of the parent private key. */
export const BIP32_HARDENED_PREFIX = 0x00;

/** Bytes of a compressed secp256k1 public key, which the data of a normal child derivation starts with. */
export const COMPRESSED_PUBLIC_KEY_BYTES = 33;

/** Bytes of a BIP-32 child index. */
export const CHILD_INDEX_BYTES = 4;
