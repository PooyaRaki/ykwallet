import { faker } from '@faker-js/faker';
import { it, expect, describe } from 'vitest';
import { wordlist } from '@scure/bip39/wordlists/english.js';
import { fakeBytes, fakeSeedWord } from '#src/testing/faker.ts';
import { validateMnemonic, entropyToMnemonic } from '@scure/bip39';
import { wordIndices, mnemonicText } from '#src/testing/mnemonic-words.ts';
import { wordIndexOf, createMnemonic, encodeMnemonic, assertValidMnemonic } from '#src/core/crypto/mnemonic.ts';

/** The whole message of a refused mnemonic, so a test notices if a word is ever added to it. */
const INVALID_MNEMONIC_ONLY = /^The mnemonic is not a valid English BIP-39 mnemonic\.$/u;

/** Published BIP-39 vectors (trezor/python-mnemonic vectors.json): 32 bytes of one repeated byte and their words. */
const BIP39_VECTORS: readonly (readonly [number, string])[] = [
  [0x00, `${'abandon '.repeat(23)}art`],
  [
    0x7f,
    'legal winner thank year wave sausage worth useful legal winner thank year wave sausage worth useful legal winner ' +
      'thank year wave sausage worth title',
  ],
  [
    0x80,
    'letter advice cage absurd amount doctor acoustic avoid letter advice cage absurd amount doctor acoustic avoid ' +
      'letter advice cage absurd amount doctor acoustic bless',
  ],
  [0xff, `${'zoo '.repeat(23)}vote`],
];

/**
 * A random source that hands out the given bytes once and keeps a reference to them, to check they get zeroed.
 *
 * @param {Buffer} bytes - The entropy to hand out.
 *
 * @returns {{ random: (length: number) => Buffer; handedOut: Buffer[] }} The source and what it handed out.
 */
function fixedRandom(bytes: Buffer): { random: (length: number) => Buffer; handedOut: Buffer[] } {
  const handedOut: Buffer[] = [];
  return {
    handedOut,
    random: (length: number): Buffer => {
      const copy = Buffer.alloc(length, bytes);
      handedOut.push(copy);
      return copy;
    },
  };
}

describe('createMnemonic', () => {
  it('gives 24 word indices that form a valid English mnemonic', () => {
    const words = createMnemonic(fakeBytes);

    expect(words).toBeInstanceOf(Uint16Array);
    expect(words).toHaveLength(24);
    expect(validateMnemonic(mnemonicText(words), wordlist)).toBe(true);
  });

  it.each(BIP39_VECTORS)('turns 32 bytes of %i into the published words', (byte, mnemonic) => {
    const { random } = fixedRandom(Buffer.alloc(32, byte));

    expect(mnemonicText(createMnemonic(random))).toBe(mnemonic);
  });

  it('gives the same words as @scure/bip39 for random entropy', () => {
    const entropy = fakeBytes(32);
    const { random } = fixedRandom(entropy);

    expect(mnemonicText(createMnemonic(random))).toBe(entropyToMnemonic(entropy, wordlist));
  });

  it('zeroes the entropy it asked for', () => {
    const { random, handedOut } = fixedRandom(fakeBytes(32));

    createMnemonic(random);

    expect(handedOut).toHaveLength(1);
    expect(handedOut[0]?.every((byte) => byte === 0)).toBe(true);
  });
});

describe('assertValidMnemonic', () => {
  it.each(BIP39_VECTORS)('accepts the published words for %i', (_byte, mnemonic) => {
    expect(() => assertValidMnemonic(wordIndices(mnemonic))).not.toThrow();
  });

  it('accepts a 12-word mnemonic', () => {
    expect(() => assertValidMnemonic(wordIndices(entropyToMnemonic(fakeBytes(16), wordlist)))).not.toThrow();
  });

  it('refuses a wrong checksum', () => {
    const words = createMnemonic(fakeBytes);
    const last = words.length - 1;
    // The low 8 bits of the 24th word are the checksum: flipping only them always breaks it.
    words[last] = (words[last] ?? 0) ^ faker.number.int({ min: 1, max: 255 });

    expect(() => assertValidMnemonic(words)).toThrow('The mnemonic is not a valid English BIP-39 mnemonic.');
  });

  it.each([2048, 65_535])('refuses the out-of-range word index %i', (index) => {
    const words = createMnemonic(fakeBytes);
    words[faker.number.int({ min: 0, max: 23 })] = index;

    expect(() => assertValidMnemonic(words)).toThrow('The mnemonic is not a valid English BIP-39 mnemonic.');
  });

  it.each([0, 11, 25])('refuses %i words', (count) => {
    expect(() => assertValidMnemonic(new Uint16Array(count))).toThrow(
      'The mnemonic is not a valid English BIP-39 mnemonic.',
    );
  });
});

describe('encodeMnemonic', () => {
  it('writes the words separated by single spaces, as ASCII bytes', () => {
    const words = createMnemonic(fakeBytes);

    expect(encodeMnemonic(words).toString('ascii')).toBe(mnemonicText(words));
  });

  it('refuses a word index outside the wordlist, without naming any word', () => {
    const words = createMnemonic(fakeBytes);
    words[faker.number.int({ min: 0, max: 23 })] = faker.number.int({ min: 2048, max: 65_535 });

    expect(() => encodeMnemonic(words)).toThrow(INVALID_MNEMONIC_ONLY);
  });

  it('returns a buffer of its own, so zeroing it leaves nothing behind', () => {
    const encoded = encodeMnemonic(createMnemonic(fakeBytes));

    expect(encoded.buffer.byteLength).toBe(encoded.length);
  });
});

describe('wordIndexOf', () => {
  it('finds the index of a word of the list', () => {
    const word = fakeSeedWord();

    expect(wordIndexOf(Buffer.from(word, 'ascii'))).toBe(wordlist.indexOf(word));
  });

  it('refuses a word in another case', () => {
    expect(wordIndexOf(Buffer.from(fakeSeedWord().toUpperCase(), 'ascii'))).toBeUndefined();
  });

  it('refuses a prefix of a word that is not a word itself', () => {
    const word = faker.helpers.arrayElement(wordlist.filter((entry) => !wordlist.includes(entry.slice(0, 3))));

    expect(wordIndexOf(Buffer.from(word.slice(0, 3), 'ascii'))).toBeUndefined();
  });

  it('refuses an empty entry', () => {
    expect(wordIndexOf(Buffer.alloc(0))).toBeUndefined();
  });

  it('leaves the entry unchanged', () => {
    const entry = Buffer.from(fakeSeedWord(), 'ascii');
    const copy = Buffer.from(entry);

    wordIndexOf(entry);

    expect(entry).toStrictEqual(copy);
  });
});
