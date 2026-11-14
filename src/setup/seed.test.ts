import { describe, expect, it } from 'bun:test';
import { faker } from '@faker-js/faker';
import { secp256k1 } from '@noble/curves/secp256k1';
import { validateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english';
import { mnemonicToAccount } from 'viem/accounts';
import { createMnemonic, deriveSigningKey } from '#src/setup/seed.ts';
import { fakeBytes, fakePassphrase } from '#src/testing/faker.ts';

const HARDHAT_MNEMONIC = 'test test test test test test test test test test test junk';
// biome-ignore lint/security/noSecrets: published Hardhat test address, not a secret.
const HARDHAT_ADDRESS = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266';

describe('createMnemonic', () => {
  it('gives 24 valid English words', () => {
    const words = createMnemonic(fakeBytes).split(' ');

    expect(words).toHaveLength(24);
    expect(words.every((word) => wordlist.includes(word))).toBe(true);
    expect(validateMnemonic(words.join(' '), wordlist)).toBe(true);
  });

  it('zeroes the entropy it asked for', () => {
    const entropy: Buffer[] = [];

    createMnemonic((length) => {
      const bytes = fakeBytes(length);
      entropy.push(bytes);
      return bytes;
    });

    expect(entropy).toHaveLength(1);
    expect(entropy[0]?.every((byte) => byte === 0)).toBe(true);
  });
});

describe('deriveSigningKey', () => {
  it('derives the published Hardhat address', () => {
    const derived = deriveSigningKey(HARDHAT_MNEMONIC, undefined, fakeBytes);

    expect(derived.address).toBe(HARDHAT_ADDRESS);
  });

  it('applies the passphrase like viem does', () => {
    const mnemonic = createMnemonic(fakeBytes);
    const passphrase = fakePassphrase();

    const withPassphrase = deriveSigningKey(mnemonic, Buffer.from(passphrase, 'latin1'), fakeBytes);
    const without = deriveSigningKey(mnemonic, undefined, fakeBytes);

    expect(withPassphrase.address).toBe(mnemonicToAccount(mnemonic, { passphrase }).address);
    expect(withPassphrase.address).not.toBe(without.address);
  });

  it('seals the private key that belongs to the public key', () => {
    const derived = deriveSigningKey(createMnemonic(fakeBytes), undefined, fakeBytes);
    const privateKey = Buffer.alloc(derived.key.length);

    derived.key.openInto(privateKey, 0);

    expect(derived.publicKey).toHaveLength(65);
    expect(Buffer.from(secp256k1.getPublicKey(privateKey, false)).toString('hex')).toBe(
      derived.publicKey.toString('hex'),
    );
    privateKey.fill(0);
  });

  it('throws on an invalid mnemonic', () => {
    const words = faker.helpers.multiple(() => faker.string.alpha(8), { count: 24 }).join(' ');

    expect(() => deriveSigningKey(words, undefined, fakeBytes)).toThrow();
  });
});
