// BIP-32 private derivation without bigints: a bigint cannot be zeroed, so the key arithmetic works on byte buffers
// (secp256k1.ts), the HMACs run in Node's OpenSSL, and every intermediate key and chain code is zeroed once used.
import { createHmac } from 'node:crypto';
import type { HmacSha512, ExtendedKey } from '#src/core/crypto/crypto.types.ts';
import { addModOrder, publicKeyOf, assertValidPrivateKey } from '#src/core/crypto/secp256k1.ts';
import {
  BIP32_KEY_BYTES,
  HARDENED_OFFSET,
  CHILD_INDEX_BYTES,
  BIP32_HARDENED_PREFIX,
  BIP32_MASTER_HMAC_KEY,
  COMPRESSED_PUBLIC_KEY_BYTES,
} from '#src/core/crypto/crypto.constants.ts';

/**
 * HMAC-SHA512 in Node's OpenSSL, which clears its copy of the key when it frees it.
 *
 * @param {Uint8Array | string} key - The HMAC key, left unchanged.
 * @param {Uint8Array} data - The message, left unchanged.
 *
 * @returns {Buffer} The 64-byte digest; the caller zeroes it.
 */
function opensslHmacSha512(key: Uint8Array | string, data: Uint8Array): Buffer {
  return createHmac('sha512', key).update(data).digest();
}

/**
 * Splits a 64-byte HMAC-SHA512 output into a key and a chain code, and zeroes the output.
 *
 * @param {Buffer} digest - HMAC output; zeroed before returning.
 *
 * @returns {ExtendedKey} Its left half as the key and its right half as the chain code, in buffers of their own.
 */
function splitDigest(digest: Buffer): ExtendedKey {
  const key = Buffer.alloc(BIP32_KEY_BYTES);
  const chainCode = Buffer.alloc(BIP32_KEY_BYTES);
  digest.copy(key, 0, 0, BIP32_KEY_BYTES);
  digest.copy(chainCode, 0, BIP32_KEY_BYTES);
  digest.fill(0);
  return { key, chainCode };
}

/**
 * Builds the HMAC data of a child derivation: `0x00 || key || index` when hardened, else the compressed public key and
 * the index.
 *
 * @param {Buffer} parentKey - The parent private key, left unchanged.
 * @param {number} index - The child index, hardened from 2^31.
 *
 * @returns {Buffer} The data, 37 bytes; the caller zeroes it.
 */
function childData(parentKey: Buffer, index: number): Buffer {
  const data = Buffer.alloc(COMPRESSED_PUBLIC_KEY_BYTES + CHILD_INDEX_BYTES);
  if (index >= HARDENED_OFFSET) {
    data[0] = BIP32_HARDENED_PREFIX;
    parentKey.copy(data, 1);
  } else {
    publicKeyOf(parentKey, 'compressed').copy(data);
  }
  data.writeUInt32BE(index, COMPRESSED_PUBLIC_KEY_BYTES);
  return data;
}

/**
 * Adds a derivation tweak to a parent private key (the key half of BIP-32 CKDpriv).
 *
 * @param {Buffer} tweak - The left half of the child HMAC, left unchanged; the caller zeroes it.
 * @param {Buffer} parentKey - The parent private key, left unchanged; the caller zeroes it.
 *
 * @returns {Buffer} The child private key, in a buffer of its own; the caller zeroes it.
 * @throws {Error} If the tweak or the child key is invalid (probability below 2^-127).
 */
function tweakPrivateKey(tweak: Buffer, parentKey: Buffer): Buffer {
  assertValidPrivateKey(tweak);
  const key = addModOrder(tweak, parentKey);
  assertValidPrivateKey(key);
  return key;
}

/**
 * Derives one private child (BIP-32 CKDpriv).
 *
 * @param {ExtendedKey} parent - The parent node, left unchanged; the caller zeroes it.
 * @param {number} index - The child index, hardened from 2^31.
 * @param {HmacSha512} hmac - Computes the HMAC-SHA512 of the derivation.
 *
 * @returns {ExtendedKey} The child node, in buffers of its own; the caller zeroes them.
 * @throws {Error} If the child is invalid (probability below 2^-127).
 */
function deriveChild(parent: ExtendedKey, index: number, hmac: HmacSha512): ExtendedKey {
  const data = childData(parent.key, index);
  const tweak = splitDigest(hmac(parent.chainCode, data));
  data.fill(0);
  try {
    return { key: tweakPrivateKey(tweak.key, parent.key), chainCode: tweak.chainCode };
  } catch (error) {
    tweak.chainCode.fill(0);
    throw error;
  } finally {
    tweak.key.fill(0);
  }
}

/**
 * Derives one private child and zeroes its parent (BIP-32 CKDpriv). The parent is zeroed only once the child exists,
 * so a failed derivation leaves it for the caller to zero.
 *
 * @param {ExtendedKey} parent - The parent node; zeroed here once the child is derived.
 * @param {number} index - The child index, hardened from 2^31.
 * @param {HmacSha512} hmac - Computes the HMAC-SHA512 of the derivation.
 *
 * @returns {ExtendedKey} The child node, in buffers of its own; the caller zeroes them.
 * @throws {Error} If the child is invalid (probability below 2^-127).
 */
function replaceWithChild(parent: ExtendedKey, index: number, hmac: HmacSha512): ExtendedKey {
  const child = deriveChild(parent, index, hmac);
  parent.key.fill(0);
  parent.chainCode.fill(0);
  return child;
}

/**
 * Derives the private key at a BIP-32 path from a seed, zeroing every intermediate node on the way.
 *
 * @param {Uint8Array} seed - The BIP-39 seed, left unchanged; the caller zeroes it.
 * @param {readonly number[]} path - Child indices from the master node, hardened from 2^31.
 * @param {HmacSha512} [hmac] - Computes each HMAC-SHA512; OpenSSL's when left out. Tests pass a scripted one to reach
 *   the invalid-key paths.
 *
 * @returns {Buffer} The 32-byte private key, in a buffer of its own; the caller zeroes it.
 * @throws {Error} If the master key or a child is invalid (probability below 2^-127).
 */
export function derivePrivateKey(seed: Uint8Array, path: readonly number[], hmac?: HmacSha512): Buffer {
  const computeHmac = hmac ?? opensslHmacSha512;
  let node = splitDigest(computeHmac(BIP32_MASTER_HMAC_KEY, seed));
  try {
    assertValidPrivateKey(node.key);
    for (const index of path) {
      node = replaceWithChild(node, index, computeHmac);
    }
  } catch (error) {
    node.key.fill(0);
    throw error;
  } finally {
    node.chainCode.fill(0);
  }
  return node.key;
}
