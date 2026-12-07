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
