// Mnemonic to signing keys with no string and no bigint holding a secret: the mnemonic and the passphrase stay in byte
// buffers, PBKDF2 and the HMACs run in Node's OpenSSL (which clears its copies when it frees them), and every buffer
// is zeroed as soon as it is used.
import { pbkdf2 } from 'node:crypto';
import { promisify } from 'node:util';
import { publicKeyOf } from '#src/core/crypto/secp256k1.ts';
import { derivePrivateKey } from '#src/core/crypto/bip32.ts';
import { SealedSecret } from '#src/shared/secrets/sealed-secret.ts';
import { PRINTABLE_ASCII } from '#src/shared/text/text.constants.ts';
import { CRYPTO_MESSAGES } from '#src/core/crypto/crypto.messages.ts';
import type { RandomBytes } from '#src/shared/secrets/secrets.types.ts';
import type { DerivedKey, DerivedKeys } from '#src/core/crypto/crypto.types.ts';
import { encodeMnemonic, assertValidMnemonic } from '#src/core/crypto/mnemonic.ts';
import {
  BIP39_SEED_BYTES,
  BIP39_SALT_PREFIX,
  BIP39_PBKDF2_ROUNDS,
  BITCOIN_DERIVATION_PATH,
  ETHEREUM_DERIVATION_PATH,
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
 * Derives the key at one BIP-32 path of a seed, and seals it.
 *
 * @param {Buffer} seed - The 64-byte BIP-39 seed; left unchanged, the caller zeroes it.
 * @param {readonly number[]} path - Child indices from the master key.
 * @param {RandomBytes} random - Source of the sealing key and nonce.
 *
 * @returns {DerivedKey} The sealed private key and its 65-byte uncompressed public key.
 * @throws {Error} If a derivation step lands on an invalid key.
 */
function deriveKeyAt(seed: Buffer, path: readonly number[], random: RandomBytes): DerivedKey {
  let privateKey: Buffer | undefined;
  try {
    privateKey = derivePrivateKey(seed, path);
    const publicKey = publicKeyOf(privateKey, 'uncompressed');
    return { key: SealedSecret.seal(privateKey, random), publicKey };
  } finally {
    privateKey?.fill(0);
  }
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
 * Derives both signing keys of a mnemonic and seals them: Ethereum (`m/44'/60'/0'/0/0`) and Bitcoin native SegWit
 * (`m/84'/0'/0'/0/0`). The BIP-39 seed is derived once and zeroed once.
 *
 * @param {Uint16Array} words - Indices into the English wordlist; left unchanged, the caller zeroes them.
 * @param {Buffer} passphrase - Printable ASCII; left unchanged.
 * @param {RandomBytes} random - Source of the sealing keys and nonces.
 *
 * @returns {Promise<DerivedKeys>} Both sealed keys; the caller destroys them. If the second fails, the first is
 * destroyed before the error is rethrown.
 * @throws {Error} If the words are not a valid mnemonic, or the passphrase is not printable ASCII.
 */
export async function deriveSigningKeys(
  words: Uint16Array,
  passphrase: Buffer,
  random: RandomBytes,
): Promise<DerivedKeys> {
  const seed = await deriveBip39Seed(words, passphrase);
  let ethereum: DerivedKey | undefined;
  try {
    ethereum = deriveKeyAt(seed, ETHEREUM_DERIVATION_PATH, random);
    return { ethereum, bitcoin: deriveKeyAt(seed, BITCOIN_DERIVATION_PATH, random) };
  } catch (error) {
    ethereum?.key.destroy();
    throw error;
  } finally {
    seed.fill(0);
  }
}
