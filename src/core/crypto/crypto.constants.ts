import { HEX_RADIX } from '#src/shared/encoding/encoding.constants.ts';

/** Added to a BIP-32 child index to make it hardened (written `'` in a path). */
export const HARDENED_OFFSET = 0x80_00_00_00;

/** BIP-44 path of the Ethereum signing key, `m/44'/60'/0'/0/0` (first account, first address), as child indices. */
export const ETHEREUM_DERIVATION_PATH: readonly number[] = [
  44 + HARDENED_OFFSET,
  60 + HARDENED_OFFSET,
  HARDENED_OFFSET,
  0,
  0,
];

/** BIP-84 path of the Bitcoin native SegWit key, `m/84'/0'/0'/0/0` (first account, first receive address). */
export const BITCOIN_DERIVATION_PATH: readonly number[] = [
  84 + HARDENED_OFFSET,
  HARDENED_OFFSET,
  HARDENED_OFFSET,
  0,
  0,
];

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

/** Entropy of the mnemonic in bytes: 32 bytes (256 bits) give 24 words. */
export const MNEMONIC_ENTROPY_BYTES = 32;

/** Bits a BIP-39 word stands for: the index into the 2048-word list. */
export const BITS_PER_WORD = 11;

/** Byte between two words of an encoded mnemonic: an ASCII space. */
export const WORD_SEPARATOR = 0x20;

/** Words in a BIP-39 wordlist. */
export const WORDLIST_SIZE = 2048;

/** Entropy bits per checksum bit in BIP-39 (the checksum is ENT / 32 bits long). */
export const ENTROPY_BITS_PER_CHECKSUM_BIT = 32;

/** Word counts BIP-39 allows: 128 to 256 bits of entropy, in steps of 32. */
export const MNEMONIC_WORD_COUNTS: readonly number[] = [12, 15, 18, 21, 24];

/** Prefix of the BIP-39 PBKDF2 salt; the passphrase follows it. */
export const BIP39_SALT_PREFIX = 'mnemonic';

/** PBKDF2-HMAC-SHA512 rounds of BIP-39. */
export const BIP39_PBKDF2_ROUNDS = 2048;

/** Bytes of a BIP-39 seed. */
export const BIP39_SEED_BYTES = 64;

/** Bytes of the longest English BIP-39 word: a typed word longer than this is refused while it is typed. */
export const SEED_WORD_MAX_BYTES = 8;

/** Words of a phrase setup restores: only 24, the length it creates. */
export const RESTORED_WORD_COUNT = 24;

/** secp256k1 curve order, used to normalise signatures to low-s. */
export const SECP256K1_N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;

/** secp256k1 curve order, big-endian, for the byte-wise private-key arithmetic of BIP-32 (a bigint cannot be zeroed). */
export const SECP256K1_ORDER_BYTES: Buffer = Buffer.from(SECP256K1_N.toString(HEX_RADIX), 'hex');

/** Upper bound (inclusive) for a low-s signature scalar. */
export const SECP256K1_HALF_N: bigint = SECP256K1_N >> 1n;

/** Size in bytes of a hash, of a private key, and of each signature scalar (r, s). */
export const SCALAR_BYTES = 32;

/** The hex digits of a 32-byte hash, after the `0x` prefix. */
export const HASH32_DIGITS_PATTERN = /^[0-9a-fA-F]{64}$/u;

/** Size in bytes of the raw r‖s signature returned by the card. */
export const RAW_SIGNATURE_BYTES: number = SCALAR_BYTES * 2;

/** Ethereum `v` values (27, 28) tried when recovering the signer. */
export const RECOVERY_IDS = ['1b', '1c'] as const;
