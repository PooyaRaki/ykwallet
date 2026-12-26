import type { Hash } from '@noble/hashes/utils.js';
import { HASHES } from '#src/core/openpgp/kdf.constants.ts';
import type { RandomBytes } from '#src/shared/secrets/secrets.types.ts';
import { OPENPGP_MESSAGES } from '#src/core/openpgp/openpgp.messages.ts';
import type { KdfDoSetup, PinReference, KdfParameters } from '#src/core/openpgp/openpgp.types.ts';
import {
  KDF_TAG,
  KDF_HASH_ID,
  KDF_ALGORITHM,
  KDF_SALT_LENGTH,
  S2K_BLOCK_BYTES,
  DEFAULT_USER_PIN,
  DEFAULT_ADMIN_PIN,
  MAX_KDF_ITERATION_OCTETS,
  KDF_SETUP_ITERATION_COUNT,
  KDF_ITERATION_COUNT_LENGTH,
} from '#src/core/openpgp/openpgp.constants.ts';

/**
 * Builds a block of whole repetitions of `unit`, about `S2K_BLOCK_BYTES` long (at least one repetition).
 *
 * @param {Buffer} unit - The `salt ‖ PIN` bytes to repeat.
 *
 * @returns {Buffer} The block; the caller must zero it. Any prefix of it is a prefix of `unit` repeated.
 */
function repeatToBlock(unit: Buffer): Buffer {
  const repetitions = Math.max(1, Math.floor(S2K_BLOCK_BYTES / unit.length));
  return Buffer.alloc(unit.length * repetitions, unit);
}

/**
 * Encodes one short-form TLV (every KDF-DO value is under 128 bytes).
 *
 * @param {number} tag - One-byte tag.
 * @param {Buffer} value - The value (copied, not modified).
 *
 * @returns {Buffer} `tag ‖ length ‖ value`.
 */
function tlv(tag: number, value: Buffer): Buffer {
  return Buffer.concat([Buffer.from([tag, value.length]), value]);
}

/**
 * Hashes a block over and over until `octets` bytes went in, the last time only part of it, and copies the digest out.
 *
 * @param {T} hash - A fresh hash; the caller destroys it.
 * @param {Buffer} block - The repeated `salt ‖ pin` block, left unchanged; the caller zeroes it.
 * @param {number} octets - How many bytes to hash in all.
 *
 * @returns {Buffer} The digest, in a buffer of its own; the caller must zero it.
 */
function digestRepeated<T extends Hash<T>>(hash: T, block: Buffer, octets: number): Buffer {
  let remaining = octets;
  while (remaining >= block.length) {
    hash.update(block);
    remaining -= block.length;
  }
  hash.update(block.subarray(0, remaining));
  const digest = hash.digest();
  const verifier = Buffer.from(digest);
  digest.fill(0);
  return verifier;
}

/**
 * OpenPGP iterated and salted S2K (RFC 4880 §3.7.1.3): hashes `salt ‖ pin` repeated and truncated to
 * `max(count, salt.length + pin.length)` octets. Every intermediate buffer is zeroed before returning.
 *
 * @param {Buffer} pin - Raw PIN bytes (not modified).
 * @param {Extract<KdfParameters, { kind: 'iterated-salted-s2k' }>} kdf - The card's S2K parameters.
 * @param {Buffer} salt - The 8-byte (or, for a lenient PW3 salt, any length) salt to hash in front of the PIN.
 *
 * @returns {Buffer} The digest; the caller must zero it.
 * @throws {Error} If the iteration count exceeds `MAX_KDF_ITERATION_OCTETS`.
 */
function iteratedSaltedS2k(
  pin: Buffer,
  kdf: Extract<KdfParameters, { kind: 'iterated-salted-s2k' }>,
  salt: Buffer,
): Buffer {
  assertKdfWithinCap(kdf);
  const unit = Buffer.concat([salt, pin]);
  const block = repeatToBlock(unit);
  const hash = HASHES[kdf.hashAlgorithm].create();
  try {
    return digestRepeated(hash, block, Math.max(kdf.iterationCount, unit.length));
  } finally {
    unit.fill(0);
    block.fill(0);
    hash.destroy();
  }
}

/**
 * Encodes the S2K iteration count of a new KDF-DO.
 *
 * @returns {Buffer} The count as a 4-byte big-endian number.
 */
function encodeIterationCount(): Buffer {
  const iterationCount = Buffer.alloc(KDF_ITERATION_COUNT_LENGTH);
  iterationCount.writeUInt32BE(KDF_SETUP_ITERATION_COUNT);
  return iterationCount;
}

/**
 * Hashes the default user and admin PINs with a new KDF, for the card to accept them once the KDF is on. The PINs and
 * their hashes are zeroed here.
 *
 * @param {KdfParameters} kdf - The new KDF parameters.
 *
 * @returns {Buffer} The PW1 and PW3 initial hash TLVs of the KDF-DO.
 */
function encodeInitialPinHashes(kdf: KdfParameters): Buffer {
  const userPin = Buffer.from(DEFAULT_USER_PIN, 'utf8');
  const adminPin = Buffer.from(DEFAULT_ADMIN_PIN, 'utf8');
  const userHash = derivePinVerifier(userPin, kdf);
  const adminHash = derivePinVerifier(adminPin, kdf, 'admin');
  const encoded = Buffer.concat([tlv(KDF_TAG.PW1_INITIAL_HASH, userHash), tlv(KDF_TAG.PW3_INITIAL_HASH, adminHash)]);
  for (const intermediate of [userPin, adminPin, userHash, adminHash]) {
    intermediate.fill(0);
  }
  return encoded;
}

/**
 * Refuses a KDF whose iteration count would make the S2K hash an unreasonable amount of data. Called when the KDF-DO
 * is parsed, and again right before hashing, so no caller can make the S2K hash an unbounded amount of data.
 *
 * @param {KdfParameters} kdf - The KDF parameters to check.
 *
 * @throws {Error} "KDF iteration count too large" if the count exceeds `MAX_KDF_ITERATION_OCTETS`.
 */
export function assertKdfWithinCap(kdf: KdfParameters): void {
  if (kdf.kind === 'iterated-salted-s2k' && kdf.iterationCount > MAX_KDF_ITERATION_OCTETS) {
    throw new Error(OPENPGP_MESSAGES.kdfIterationsTooLarge(kdf.iterationCount));
  }
}

/**
 * Derives what the card expects for a PIN: the PIN itself without KDF, or its S2K digest with KDF. The admin PIN
 * (PW3) uses the PW3 salt, or the PW1 salt when the KDF-DO has none (OpenPGP card 3.4 §4.3.2).
 *
 * @param {Buffer} pin - Raw PIN bytes (not modified).
 * @param {KdfParameters} kdf - The card's KDF parameters.
 * @param {PinReference} [reference] - Whose PIN this is (default the user PIN).
 *
 * @returns {Buffer} A new buffer the caller must zero after use.
 * @throws {Error} If the KDF iteration count exceeds `MAX_KDF_ITERATION_OCTETS`.
 */
export function derivePinVerifier(pin: Buffer, kdf: KdfParameters, reference: PinReference = 'user'): Buffer {
  if (kdf.kind === 'none') {
    return Buffer.from(pin);
  }
  const salt = reference === 'admin' ? (kdf.pw3Salt ?? kdf.pw1Salt) : kdf.pw1Salt;
  return iteratedSaltedS2k(pin, kdf, salt);
}

/**
 * Builds the KDF-DO that turns on the iterated-salted S2K (SHA-256) with fresh random salts, and the initial hashes of
 * the default user and admin PINs, so the card accepts the default PINs afterwards.
 *
 * @param {RandomBytes} random - Source of the three 8-byte salts.
 *
 * @returns {KdfDoSetup} The parameters and the TLV bytes to PUT DATA into DO F9.
 */
export function createKdfDo(random: RandomBytes): KdfDoSetup {
  const pw1Salt = random(KDF_SALT_LENGTH);
  const resettingCodeSalt = random(KDF_SALT_LENGTH);
  const pw3Salt = random(KDF_SALT_LENGTH);
  const kdf: KdfParameters = {
    kind: 'iterated-salted-s2k',
    hashAlgorithm: 'sha256',
    iterationCount: KDF_SETUP_ITERATION_COUNT,
    pw1Salt,
    pw3Salt,
  };
  const encoded = Buffer.concat([
    tlv(KDF_TAG.ALGORITHM, Buffer.from([KDF_ALGORITHM.ITERATED_SALTED_S2K])),
    tlv(KDF_TAG.HASH_ALGORITHM, Buffer.from([KDF_HASH_ID.SHA256])),
    tlv(KDF_TAG.ITERATION_COUNT, encodeIterationCount()),
    tlv(KDF_TAG.PW1_SALT, pw1Salt),
    tlv(KDF_TAG.RESETTING_CODE_SALT, resettingCodeSalt),
    tlv(KDF_TAG.PW3_SALT, pw3Salt),
    encodeInitialPinHashes(kdf),
  ]);
  return { kdf, encoded };
}
