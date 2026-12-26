import { faker } from '@faker-js/faker';
import { it, vi, expect, describe } from 'vitest';
import { mnemonicToAccount } from 'viem/accounts';
import { addressOf } from '#src/testing/address-of.ts';
import { secp256k1 } from '@noble/curves/secp256k1.js';
import { createMnemonic } from '#src/core/crypto/mnemonic.ts';
import { fakeBytes, fakePassphrase } from '#src/testing/faker.ts';
import { SealedSecret } from '#src/shared/secrets/sealed-secret.ts';
import { CRYPTO_MESSAGES } from '#src/core/crypto/crypto.messages.ts';
import { wordIndices, mnemonicText } from '#src/testing/mnemonic-words.ts';
import { compressPublicKey } from '#src/core/crypto/compress-public-key.ts';
import { deriveBip39Seed, deriveSigningKeys } from '#src/core/crypto/seed.ts';

/** The whole message of a refused mnemonic, so a test notices if a word is ever added to it. */
const INVALID_MNEMONIC_ONLY = /^The mnemonic is not a valid English BIP-39 mnemonic\.$/u;

const HARDHAT_MNEMONIC = 'test test test test test test test test test test test junk';
const HARDHAT_ADDRESS = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266';

/** BIP-84 test vector: `abandon` ×11 `about`, empty passphrase, and the public key of `m/84'/0'/0'/0/0`. */
const BIP84_MNEMONIC = `${'abandon '.repeat(11)}about`;
const BIP84_PUBLIC_KEY = '0330d54fd0dd420a6e5f8d3624f5f3482cae350f79d5f0753bf5beef9c2d91af3c';

/** Published BIP-39 vectors (trezor/python-mnemonic vectors.json), all with the passphrase `TREZOR`. */
const VECTOR_PASSPHRASE = 'TREZOR';
const SEED_VECTORS: readonly (readonly [string, string])[] = [
  [
    `${'abandon '.repeat(23)}art`,
    'bda85446c68413707090a52022edd26a1c9462295029f2e60cd7c4f2bbd3097170af7a4d73245cafa9c3cca8d561a7c3de6f5d4a10be8ed2a5e608d68f92fcc8',
  ],
  [
    `${'zoo '.repeat(23)}vote`,
    'dd48c104698c30cfe2b6142103248622fb7bb0ff692eebb00089b32d22484e1613912f0a5b694407be899ffd31ed3992c456cdf60f5d4564b8ba3f05a69890ad',
  ],
];

describe('deriveBip39Seed', () => {
  it.each(SEED_VECTORS)('derives the published seed of %s', async (mnemonic, seed) => {
    const derived = await deriveBip39Seed(wordIndices(mnemonic), Buffer.from(VECTOR_PASSPHRASE, 'ascii'));

    expect(derived.toString('hex')).toBe(seed);
  });

  it.each([
    ['a byte above ASCII', 0xc3],
    ['a control byte', 0x09],
  ])('refuses a passphrase with %s, which BIP-39 normalisation could change', async (_name, byte) => {
    const passphrase = Buffer.from(fakePassphrase(), 'ascii');
    passphrase[faker.number.int({ min: 0, max: passphrase.length - 1 })] = byte;

    await expect(deriveBip39Seed(createMnemonic(fakeBytes), passphrase)).rejects.toThrow(
      CRYPTO_MESSAGES.passphraseNotAscii,
    );
  });

  it('leaves the passphrase for the caller to zero', async () => {
    const passphrase = Buffer.from(fakePassphrase(), 'ascii');
    const copy = Buffer.from(passphrase);

    await deriveBip39Seed(createMnemonic(fakeBytes), passphrase);

    expect(passphrase).toStrictEqual(copy);
  });
});

describe('deriveSigningKeys', () => {
  it('derives the published Hardhat address', async () => {
    const derived = await deriveSigningKeys(wordIndices(HARDHAT_MNEMONIC), Buffer.alloc(0), fakeBytes);

    expect(addressOf(derived.ethereum.publicKey)).toBe(HARDHAT_ADDRESS);
  });

  it('derives the BIP-84 vector for the bitcoin key', async () => {
    const derived = await deriveSigningKeys(wordIndices(BIP84_MNEMONIC), Buffer.alloc(0), fakeBytes);

    expect(Buffer.from(compressPublicKey(derived.bitcoin.publicKey)).toString('hex')).toBe(BIP84_PUBLIC_KEY);
    expect(derived.bitcoin.publicKey).toHaveLength(65);
  });

  it('destroys the ethereum key when the bitcoin derivation fails', async () => {
    const failure = new Error(faker.lorem.sentence());
    const realSeal = SealedSecret.seal.bind(SealedSecret);
    const seal = vi.spyOn(SealedSecret, 'seal');
    seal.mockImplementationOnce(realSeal).mockImplementationOnce(() => {
      throw failure;
    });
    const destroy = vi.spyOn(SealedSecret.prototype, 'destroy');

    try {
      await expect(deriveSigningKeys(createMnemonic(fakeBytes), Buffer.alloc(0), fakeBytes)).rejects.toBe(failure);
      expect(destroy).toHaveBeenCalledExactlyOnceWith();
    } finally {
      seal.mockRestore();
      destroy.mockRestore();
    }
  });
});

describe('deriveSigningKeys passphrase and sealing', () => {
  it.each([undefined, 1, 256])('applies a passphrase of length %p like viem does', async (length) => {
    const words = createMnemonic(fakeBytes);
    const passphrase = fakePassphrase(length);

    const withPassphrase = await deriveSigningKeys(words, Buffer.from(passphrase, 'ascii'), fakeBytes);
    const without = await deriveSigningKeys(words, Buffer.alloc(0), fakeBytes);

    expect(addressOf(withPassphrase.ethereum.publicKey)).toBe(
      mnemonicToAccount(mnemonicText(words), { passphrase }).address,
    );
    expect(withPassphrase.ethereum.publicKey).not.toStrictEqual(without.ethereum.publicKey);
  });

  it.each(['ethereum', 'bitcoin'] as const)(
    'seals the %s private key that belongs to its public key',
    async (chain) => {
      const keys = await deriveSigningKeys(
        createMnemonic(fakeBytes),
        Buffer.from(fakePassphrase(), 'ascii'),
        fakeBytes,
      );
      const derived = keys[chain];
      const privateKey = Buffer.alloc(derived.key.length);

      derived.key.openInto(privateKey, 0);

      expect(derived.publicKey).toHaveLength(65);
      expect(Buffer.from(secp256k1.getPublicKey(privateKey, false)).toString('hex')).toBe(
        derived.publicKey.toString('hex'),
      );
      privateKey.fill(0);
    },
  );
});

describe('deriveSigningKeys inputs', () => {
  it('leaves the words for the caller to zero', async () => {
    const words = createMnemonic(fakeBytes);
    const copy = Uint16Array.from(words);

    await deriveSigningKeys(words, Buffer.from(fakePassphrase(), 'ascii'), fakeBytes);

    expect(words).toStrictEqual(copy);
  });

  it('refuses words with a wrong checksum, without naming them', async () => {
    const words = createMnemonic(fakeBytes);
    const last = words.length - 1;
    words[last] = (words[last] ?? 0) ^ faker.number.int({ min: 1, max: 255 });

    await expect(deriveSigningKeys(words, Buffer.from(fakePassphrase(), 'ascii'), fakeBytes)).rejects.toThrow(
      INVALID_MNEMONIC_ONLY,
    );
  });
});
