import { secp256k1 } from '@noble/curves/secp256k1';
import { HDKey } from '@scure/bip32';
import { entropyToMnemonic, mnemonicToSeedSync, validateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english';
import { publicKeyToAddress } from 'viem/utils';
import { SealedSecret } from '#src/secrets/sealed-secret.ts';
import { DERIVATION_PATH, MNEMONIC_ENTROPY_BYTES } from '#src/setup/setup.constants.ts';
import type { RandomBytes } from '#src/types/random.types.ts';
import type { DerivedKey } from '#src/types/setup.types.ts';

/**
 * Creates a new 24-word English BIP-39 mnemonic.
 *
 * @param {RandomBytes} random - Source of the 256 bits of entropy.
 *
 * @returns {string} The 24 words separated by single spaces. The caller owns it and must not log or store it.
 */
export function createMnemonic(random: RandomBytes): string {
  const entropy = random(MNEMONIC_ENTROPY_BYTES);
  try {
    return entropyToMnemonic(entropy, wordlist);
  } finally {
    entropy.fill(0);
  }
}

/**
 * Derives the signing key at `m/44'/60'/0'/0/0` and seals it. No copy of the private key or the seed that this
 * code holds outlives the call (bip32 intermediates and the mnemonic string are out of its reach).
 *
 * @param {string} mnemonic - The BIP-39 mnemonic.
 * @param {Buffer | undefined} passphrase - The optional BIP-39 passphrase, printable ASCII; the caller zeroes it.
 * @param {RandomBytes} random - Source of the sealing key and nonce.
 *
 * @returns {DerivedKey} The sealed private key, its uncompressed public key and its address.
 * @throws {Error} If the mnemonic is invalid, or if the derived key has no private key.
 */
export function deriveSigningKey(mnemonic: string, passphrase: Buffer | undefined, random: RandomBytes): DerivedKey {
  if (!validateMnemonic(mnemonic, wordlist)) {
    throw new Error('The mnemonic is not a valid English BIP-39 mnemonic.');
  }
  const seed = mnemonicToSeedSync(mnemonic, passphrase?.toString('latin1') ?? '');
  const root = HDKey.fromMasterSeed(seed);
  const child = root.derive(DERIVATION_PATH);
  const privateKey = Uint8Array.from(child.privateKey ?? []); // never empty for a derived key; an empty one fails below
  try {
    const publicKey = Buffer.from(secp256k1.getPublicKey(privateKey, false));
    const address = publicKeyToAddress(`0x${publicKey.toString('hex')}`);
    return { key: SealedSecret.seal(privateKey, random), publicKey, address };
  } finally {
    privateKey.fill(0);
    child.wipePrivateData();
    root.wipePrivateData();
    seed.fill(0);
  }
}
