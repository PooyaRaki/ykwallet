// Mnemonic to signing key with no string and no bigint holding a secret: the mnemonic and the passphrase stay in byte
// buffers, PBKDF2 and the HMACs run in Node's OpenSSL (which clears its copies when it frees them), and every buffer
// is zeroed as soon as it is used.
import { pbkdf2 } from 'node:crypto';
import { promisify } from 'node:util';
import { publicKeyOf } from '#src/core/crypto/secp256k1.ts';
import { derivePrivateKey } from '#src/core/crypto/bip32.ts';
import type { DerivedKey } from '#src/core/crypto/crypto.types.ts';
import { SealedSecret } from '#src/shared/secrets/sealed-secret.ts';
import { PRINTABLE_ASCII } from '#src/shared/text/text.constants.ts';
import { CRYPTO_MESSAGES } from '#src/core/crypto/crypto.messages.ts';
import type { RandomBytes } from '#src/shared/secrets/secrets.types.ts';
import { encodeMnemonic, assertValidMnemonic } from '#src/core/crypto/mnemonic.ts';
import {
  DERIVATION_PATH,
  BIP39_SEED_BYTES,
  BIP39_SALT_PREFIX,
  BIP39_PBKDF2_ROUNDS,
} from '#src/core/crypto/crypto.constants.ts';

/** PBKDF2 on libuv's thread pool, so signals and the terminal stay responsive while it runs. */
const pbkdf2Async: (
  password: Buffer,
  salt: Buffer,
  iterations: number,
  keyLength: number,
  digest: string,
) => Promise<Buffer> = promisify(pbkdf2);

/**
 * Builds the BIP-39 PBKDF2 salt, `mnemonic` followed by the passphrase.
 *
 * @param {Buffer} passphrase - Printable ASCII; left unchanged.
 *
 * @returns {Buffer} The salt; the caller zeroes it.
 * @throws {Error} If the passphrase is not printable ASCII, which NFKD normalisation could change.
 */
function passphraseSalt(passphrase: Buffer): Buffer {
  if (passphrase.some((byte) => byte < PRINTABLE_ASCII.FIRST || byte > PRINTABLE_ASCII.LAST)) {
    throw new Error(CRYPTO_MESSAGES.passphraseNotAscii);
  }
  const salt = Buffer.alloc(BIP39_SALT_PREFIX.length + passphrase.length);
  salt.write(BIP39_SALT_PREFIX, 0, 'ascii');
  passphrase.copy(salt, BIP39_SALT_PREFIX.length);
  return salt;
}

/**
 * Derives the 64-byte BIP-39 seed of a mnemonic and passphrase.
 *
 * @param {Uint16Array} words - Indices into the English wordlist; left unchanged, the caller zeroes them.
 * @param {Buffer} passphrase - Printable ASCII; left unchanged.
 *
 * @returns {Promise<Buffer>} The seed; the caller zeroes it.
 * @throws {Error} If the words are not a valid mnemonic, or the passphrase is not printable ASCII.
 */
export async function deriveBip39Seed(words: Uint16Array, passphrase: Buffer): Promise<Buffer> {
  assertValidMnemonic(words);
  const salt = passphraseSalt(passphrase);
  const password = encodeMnemonic(words);
  try {
    return await pbkdf2Async(password, salt, BIP39_PBKDF2_ROUNDS, BIP39_SEED_BYTES, 'sha512');
  } finally {
    password.fill(0);
    salt.fill(0);
  }
}

/**
 * Derives the Ethereum signing key (`m/44'/60'/0'/0/0`) of a mnemonic, and seals it.
 *
 * @param {Uint16Array} words - Indices into the English wordlist; left unchanged, the caller zeroes them.
 * @param {Buffer} passphrase - Printable ASCII; left unchanged.
 * @param {RandomBytes} random - Source of the sealing key and nonce.
 *
 * @returns {Promise<DerivedKey>} The sealed private key and its 65-byte uncompressed public key.
 * @throws {Error} If the words are not a valid mnemonic, or the passphrase is not printable ASCII.
 */
export async function deriveSigningKey(
  words: Uint16Array,
  passphrase: Buffer,
  random: RandomBytes,
): Promise<DerivedKey> {
  const seed = await deriveBip39Seed(words, passphrase);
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
