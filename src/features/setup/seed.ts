// Mnemonic to signing key with no string and no bigint holding a secret: the mnemonic and the passphrase stay in byte
// buffers, PBKDF2 and the HMACs run in Node's OpenSSL (which clears its copies when it frees them), and every buffer
// is zeroed as soon as it is used.
import { pbkdf2Sync } from 'node:crypto';
import { derivePrivateKey } from '#src/features/setup/bip32.ts';
import { SealedSecret } from '#src/shared/secrets/sealed-secret.ts';
import type { DerivedKey } from '#src/features/setup/setup.types.ts';
import { PRINTABLE_ASCII } from '#src/terminal/terminal.constants.ts';
import type { RandomBytes } from '#src/shared/secrets/random.types.ts';
import { DERIVATION_PATH } from '#src/features/setup/bip32.constants.ts';
import { publicKeyOf } from '#src/features/setup/secp256k1-public-key.ts';
import { PASSPHRASE_NOT_ASCII_MESSAGE } from '#src/features/setup/setup.constants.ts';
import { encodeMnemonic, assertValidMnemonic } from '#src/features/setup/mnemonic.ts';
import { BIP39_SEED_BYTES, BIP39_SALT_PREFIX, BIP39_PBKDF2_ROUNDS } from '#src/features/setup/mnemonic.constants.ts';

/**
 * Builds the BIP-39 PBKDF2 salt, `mnemonic` followed by the passphrase.
 *
 * @param {Buffer | undefined} passphrase - Printable ASCII, or `undefined` for none; left unchanged.
 *
 * @returns {Buffer} The salt; the caller zeroes it.
 * @throws {Error} If the passphrase is not printable ASCII, which NFKD normalisation could change.
 */
function passphraseSalt(passphrase: Buffer | undefined): Buffer {
  const phrase = passphrase ?? Buffer.alloc(0);
  if (phrase.some((byte) => byte < PRINTABLE_ASCII.FIRST || byte > PRINTABLE_ASCII.LAST)) {
    throw new Error(PASSPHRASE_NOT_ASCII_MESSAGE);
  }
  const salt = Buffer.alloc(BIP39_SALT_PREFIX.length + phrase.length);
  salt.write(BIP39_SALT_PREFIX, 0, 'ascii');
  phrase.copy(salt, BIP39_SALT_PREFIX.length);
  return salt;
}

/**
 * Derives the 64-byte BIP-39 seed of a mnemonic and passphrase.
 *
 * @param {Uint16Array} words - Indices into the English wordlist; left unchanged, the caller zeroes them.
 * @param {Buffer | undefined} passphrase - Printable ASCII, or `undefined` for none; left unchanged.
 *
 * @returns {Buffer} The seed; the caller zeroes it.
 * @throws {Error} If the words are not a valid mnemonic, or the passphrase is not printable ASCII.
 */
export function deriveBip39Seed(words: Uint16Array, passphrase: Buffer | undefined): Buffer {
  assertValidMnemonic(words);
  const salt = passphraseSalt(passphrase);
  const password = encodeMnemonic(words);
  try {
    return pbkdf2Sync(password, salt, BIP39_PBKDF2_ROUNDS, BIP39_SEED_BYTES, 'sha512');
  } finally {
    password.fill(0);
    salt.fill(0);
  }
}

/**
 * Derives the Ethereum signing key (`m/44'/60'/0'/0/0`) of a mnemonic, and seals it.
 *
 * @param {Uint16Array} words - Indices into the English wordlist; left unchanged, the caller zeroes them.
 * @param {Buffer | undefined} passphrase - Printable ASCII, or `undefined` for none; left unchanged.
 * @param {RandomBytes} random - Source of the sealing key and nonce.
 *
 * @returns {DerivedKey} The sealed private key and its 65-byte uncompressed public key.
 * @throws {Error} If the words are not a valid mnemonic, or the passphrase is not printable ASCII.
 */
export function deriveSigningKey(words: Uint16Array, passphrase: Buffer | undefined, random: RandomBytes): DerivedKey {
  const seed = deriveBip39Seed(words, passphrase);
  let privateKey: Buffer | undefined;
  try {
    privateKey = derivePrivateKey(seed, DERIVATION_PATH);
    const publicKey = publicKeyOf(privateKey, 'uncompressed');
    return { key: SealedSecret.seal(privateKey, random), publicKey };
  } finally {
    seed.fill(0);
    privateKey?.fill(0);
  }
}
