// A mnemonic lives here only as a Uint16Array of word indices, never as a string: a string cannot be zeroed, so it
// would stay in the heap after setup. The English words themselves are public; only their order is the secret.
import { createHash } from 'node:crypto';
import { wordlist } from '@scure/bip39/wordlists/english.js';
import { CRYPTO_MESSAGES } from '#src/core/crypto/crypto.messages.ts';
import type { RandomBytes } from '#src/shared/secrets/secrets.types.ts';
import { BITS_PER_BYTE } from '#src/shared/encoding/encoding.constants.ts';
import {
  BITS_PER_WORD,
  WORDLIST_SIZE,
  WORD_SEPARATOR,
  MNEMONIC_WORD_COUNTS,
  MNEMONIC_ENTROPY_BYTES,
  ENTROPY_BITS_PER_CHECKSUM_BIT,
} from '#src/core/crypto/crypto.constants.ts';

/**
 * Reads one bit of the entropy followed by its checksum, as BIP-39 lays them out.
 *
 * @param {Buffer} entropy - The entropy bytes.
 * @param {Buffer} checksum - SHA-256 of the entropy; only its first bits are used.
 * @param {number} position - Bit position from the start of the entropy, most significant bit first.
 *
 * @returns {number} The bit, 0 or 1.
 */
function readBit(entropy: Buffer, checksum: Buffer, position: number): number {
  const entropyBits = entropy.length * BITS_PER_BYTE;
  const source = position < entropyBits ? entropy : checksum;
  const offset = position < entropyBits ? position : position - entropyBits;
  return (source.readUInt8(Math.floor(offset / BITS_PER_BYTE)) >> (BITS_PER_BYTE - 1 - (offset % BITS_PER_BYTE))) & 1;
}

/**
 * Reads the 11 bits of one word index from entropy followed by its checksum.
 *
 * @param {Buffer} entropy - The entropy, left unchanged.
 * @param {Buffer} checksum - The SHA-256 of the entropy, left unchanged.
 * @param {number} word - The word's position in the mnemonic, from 0.
 *
 * @returns {number} The word index, below 2048.
 */
function readWordIndex(entropy: Buffer, checksum: Buffer, word: number): number {
  let index = 0;
  for (let bit = 0; bit < BITS_PER_WORD; bit += 1) {
    index = (index << 1) | readBit(entropy, checksum, word * BITS_PER_WORD + bit);
  }
  return index;
}

/**
 * Splits entropy and its checksum into 11-bit word indices.
 *
 * @param {Buffer} entropy - 16 to 32 bytes, a multiple of 4; the caller zeroes it.
 *
 * @returns {Uint16Array} The word indices; the caller zeroes them.
 */
function entropyToWords(entropy: Buffer): Uint16Array {
  const checksum = createHash('sha256').update(entropy).digest();
  try {
    const entropyBits = entropy.length * BITS_PER_BYTE;
    const words = new Uint16Array((entropyBits + entropyBits / ENTROPY_BITS_PER_CHECKSUM_BIT) / BITS_PER_WORD);
    for (let word = 0; word < words.length; word += 1) {
      words[word] = readWordIndex(entropy, checksum, word);
    }
    return words;
  } finally {
    checksum.fill(0);
  }
}

/**
 * Sets one bit of the entropy, counted from the most significant bit of the first byte.
 *
 * @param {Buffer} entropy - The entropy being packed; changed in place.
 * @param {number} position - The bit's position, below the entropy's bit count.
 * @param {number} bit - 0 or 1.
 */
function setEntropyBit(entropy: Buffer, position: number, bit: number): void {
  const byte = Math.floor(position / BITS_PER_BYTE);
  const shifted = bit << (BITS_PER_BYTE - 1 - (position % BITS_PER_BYTE));
  entropy.writeUInt8(entropy.readUInt8(byte) | shifted, byte);
}

/**
 * Packs the entropy bits of word indices back into bytes, leaving out the checksum bits.
 *
 * @param {Uint16Array} words - Word indices, each below 2048, in a count BIP-39 allows.
 *
 * @returns {Buffer} The entropy; the caller zeroes it.
 */
function wordsToEntropy(words: Uint16Array): Buffer {
  const totalBits = words.length * BITS_PER_WORD;
  const entropyBits = (totalBits * ENTROPY_BITS_PER_CHECKSUM_BIT) / (ENTROPY_BITS_PER_CHECKSUM_BIT + 1);
  const entropy = Buffer.alloc(entropyBits / BITS_PER_BYTE);
  for (const [wordIndex, word] of words.entries()) {
    for (let bitInWord = 0; bitInWord < BITS_PER_WORD; bitInWord += 1) {
      const position = wordIndex * BITS_PER_WORD + bitInWord;
      // The bits past the entropy are the checksum, which the entropy does not hold.
      if (position < entropyBits) {
        setEntropyBit(entropy, position, (word >> (BITS_PER_WORD - 1 - bitInWord)) & 1);
      }
    }
  }
  return entropy;
}

/**
 * Gives the English word of an index.
 *
 * @param {number} index - Index into the English BIP-39 wordlist.
 *
 * @returns {string} The word (public; the wordlist holds it anyway).
 * @throws {Error} If the index is outside the wordlist.
 */
function wordAt(index: number): string {
  const word = wordlist[index];
  if (word === undefined) {
    throw new Error(CRYPTO_MESSAGES.invalidMnemonic);
  }
  return word;
}

/**
 * Creates a fresh 24-word mnemonic from 256 bits of entropy.
 *
 * @param {RandomBytes} random - Source of the entropy, which is zeroed after use.
 *
 * @returns {Uint16Array} 24 indices into the English wordlist; the caller zeroes them once the words are shown.
 */
export function createMnemonic(random: RandomBytes): Uint16Array {
  const entropy = random(MNEMONIC_ENTROPY_BYTES);
  try {
    return entropyToWords(entropy);
  } finally {
    entropy.fill(0);
  }
}

/**
 * Checks word indices form a valid English BIP-39 mnemonic: an allowed word count, indices in the wordlist, and the
 * right checksum. The error never names a word.
 *
 * @param {Uint16Array} words - The word indices.
 *
 * @throws {Error} If the mnemonic is not valid.
 */
export function assertValidMnemonic(words: Uint16Array): void {
  if (!MNEMONIC_WORD_COUNTS.includes(words.length) || words.some((index) => index >= WORDLIST_SIZE)) {
    throw new Error(CRYPTO_MESSAGES.invalidMnemonic);
  }
  const entropy = wordsToEntropy(words);
  const expected = entropyToWords(entropy);
  entropy.fill(0);
  const doesMatch = expected.every((index, position) => index === words[position]);
  expected.fill(0);
  if (!doesMatch) {
    throw new Error(CRYPTO_MESSAGES.invalidMnemonic);
  }
}

/**
 * Writes the words, separated by single spaces, as ASCII bytes: the PBKDF2 password of BIP-39. English words are ASCII,
 * so NFKD normalisation leaves them as they are.
 *
 * @param {Uint16Array} words - Indices into the English wordlist.
 *
 * @returns {Buffer} A buffer of its own (not a pool slice); the caller zeroes it.
 * @throws {Error} If an index is outside the wordlist.
 */
export function encodeMnemonic(words: Uint16Array): Buffer {
  const length = words.reduce((total, index) => total + wordAt(index).length, Math.max(words.length - 1, 0));
  const encoded = Buffer.alloc(length);
  let offset = 0;
  for (const [position, index] of words.entries()) {
    if (position > 0) {
      offset = encoded.writeUInt8(WORD_SEPARATOR, offset);
    }
    offset += encoded.write(wordAt(index), offset, 'ascii');
  }
  return encoded;
}

/**
 * Finds the English wordlist index of a typed word, comparing bytes, so the entry never becomes a string. Only an
 * exact match counts: no other case, no prefix.
 *
 * @param {Buffer} entry - The typed bytes; left unchanged, the caller zeroes them.
 *
 * @returns {number | undefined} The index, or `undefined` if the entry is not a word of the list.
 */
export function wordIndexOf(entry: Buffer): number | undefined {
  const index = wordlist.findIndex(
    (word) => word.length === entry.length && entry.every((byte, position) => byte === word.charCodeAt(position)),
  );
  return index === -1 ? undefined : index;
}
