import { formatTag } from '#src/shared/encoding/hex.ts';
import { assertKdfWithinCap } from '#src/core/openpgp/kdf.ts';
import { parseWith } from '#src/shared/validation/validation.ts';
import { OPENPGP_MESSAGES } from '#src/core/openpgp/openpgp.messages.ts';
import { findTlvValue, readTlvSequence } from '#src/core/apdu/ber-tlv.ts';
import type { KeySlot, PwStatus, TouchPolicy, KdfParameters } from '#src/core/openpgp/openpgp.types.ts';
import { pwStatusSchema, aidSerialSchema, iteratedSaltedS2kSchema } from '#src/core/openpgp/openpgp.schemas.ts';
import {
  KDF_TAG,
  KDF_NONE,
  KEY_SLOT,
  KDF_DO_TAGS,
  KDF_ALGORITHM,
  DATA_OBJECT_TAG,
  FINGERPRINT_LENGTH,
  FINGERPRINTS_LENGTH,
  TOUCH_POLICY_BY_UIF,
} from '#src/core/openpgp/openpgp.constants.ts';

/**
 * Checks whether a TLV value is the single byte `expected`.
 *
 * @param {Buffer | undefined} value - TLV value, or `undefined` if the tag was absent.
 * @param {number} expected - The byte the value must hold.
 *
 * @returns {boolean} `true` when the value is exactly that one byte.
 */
function isSingleByte(value: Buffer | undefined, expected: number): boolean {
  return value?.length === 1 && value.at(0) === expected;
}

/**
 * Splits a KDF-DO into its fields by tag, refusing a repeated tag or one the specification does not define.
 *
 * @param {Buffer} kdfDo - Value of DO F9.
 *
 * @returns {ReadonlyMap<number, Buffer>} Each field's value by tag.
 * @throws {Error} If the TLV is malformed, a tag repeats or a tag is not in `KDF_DO_TAGS`.
 */
function kdfDoFields(kdfDo: Buffer): ReadonlyMap<number, Buffer> {
  const fields = new Map<number, Buffer>();
  for (const { tag, value } of readTlvSequence(kdfDo)) {
    if (!KDF_DO_TAGS.has(tag)) {
      throw new Error(OPENPGP_MESSAGES.kdfUnexpectedTag(formatTag(tag)));
    }
    if (fields.has(tag)) {
      throw new Error(OPENPGP_MESSAGES.kdfRepeatedTag(formatTag(tag)));
    }
    fields.set(tag, value);
  }
  return fields;
}

/**
 * Decodes a non-empty KDF-DO.
 *
 * @param {Buffer} kdfDo - Value of DO F9.
 *
 * @returns {KdfParameters} `none`, or the iterated-salted S2K parameters.
 * @throws {Error} If the KDF-DO is malformed, repeats a tag, has an unknown tag, or describes anything but none or
 * iterated-salted S2K with SHA-256/512.
 */
function decodeKdfDo(kdfDo: Buffer): KdfParameters {
  const tlv = kdfDoFields(kdfDo);
  const algorithm = tlv.get(KDF_TAG.ALGORITHM);
  if (isSingleByte(algorithm, KDF_ALGORITHM.NONE)) {
    return KDF_NONE;
  }
  if (!isSingleByte(algorithm, KDF_ALGORITHM.ITERATED_SALTED_S2K)) {
    throw new Error(OPENPGP_MESSAGES.kdfNotIteratedSalted);
  }
  const fields = {
    hashAlgorithm: tlv.get(KDF_TAG.HASH_ALGORITHM),
    iterationCount: tlv.get(KDF_TAG.ITERATION_COUNT),
    pw1Salt: tlv.get(KDF_TAG.PW1_SALT),
    pw3Salt: tlv.get(KDF_TAG.PW3_SALT),
  };
  const parsed = parseWith(iteratedSaltedS2kSchema, fields, 'KDF-DO');
  return { kind: 'iterated-salted-s2k', ...parsed, pw3Salt: parsed.pw3Salt };
}

/**
 * Extracts the card serial number from the application identifier.
 *
 * @param {Buffer} aid - Value of DO 4F.
 *
 * @returns {string} The serial as 8 upper-case hex digits.
 * @throws {Error} If the AID is not a 16-byte OpenPGP AID.
 */
export function parseSerial(aid: Buffer): string {
  return parseWith(aidSerialSchema, aid, 'AID');
}

/**
 * Decodes the touch policy of the signature key from its UIF data object.
 *
 * @param {Buffer | undefined} uif - Value of DO D6, or `undefined` if the card rejected the read.
 *
 * @returns {TouchPolicy} The touch policy, or `unknown` if the read failed or the value is not recognised.
 */
export function parseTouchPolicy(uif: Buffer | undefined): TouchPolicy {
  const policyByte = uif?.at(0);
  return policyByte === undefined ? 'unknown' : (TOUCH_POLICY_BY_UIF[policyByte] ?? 'unknown');
}

/**
 * Decodes the PW status bytes: whether PW1 stays valid for several signatures, and the remaining PW1 tries.
 *
 * @param {Buffer} pwStatus - Value of DO C4.
 *
 * @returns {PwStatus} The PW1 validity flag and the remaining PW1 tries.
 * @throws {Error} If the value is not 7 bytes or the first byte is not 00/01.
 */
export function parsePwStatus(pwStatus: Buffer): PwStatus {
  return parseWith(pwStatusSchema, pwStatus, OPENPGP_MESSAGES.command.pwStatus);
}

/**
 * Decodes the KDF-DO.
 *
 * @param {Buffer | undefined} kdfDo - Value of DO F9, or `undefined` if the card does not have it.
 *
 * @returns {KdfParameters} `none` for an absent, empty or `81 01 00` KDF-DO, else the iterated-salted S2K parameters.
 * @throws {Error} "unsupported KDF" for anything else (including a repeated or unknown tag), and "KDF iteration count too
 * large" above `MAX_KDF_ITERATION_OCTETS`.
 */
export function parseKdfDo(kdfDo: Buffer | undefined): KdfParameters {
  if (kdfDo === undefined || kdfDo.length === 0) {
    return KDF_NONE;
  }
  let kdf: KdfParameters;
  try {
    kdf = decodeKdfDo(kdfDo);
  } catch (error) {
    throw new Error(OPENPGP_MESSAGES.kdfUnsupported, { cause: error });
  }
  assertKdfWithinCap(kdf);
  return kdf;
}

/**
 * Finds a key slot's fingerprint in the application related data (DO 6E). A YubiKey 5 sends 6E wrapped in its
 * tag, holding 4F (AID), 5F 52 (historical bytes), 7F 74 (general feature management) and then 73 (the discretionary
 * data objects, which hold C5). The bare content of 6E is accepted too.
 *
 * @param {Buffer} applicationRelatedData - Response of GET DATA 6E, with or without the 6E tag and length.
 * @param {KeySlot} slot - Whose fingerprint: signature (bytes 0–19 of C5) or authentication (bytes 40–59).
 *
 * @returns {Buffer} The slot's 20 bytes of DO C5, all zero if no key was written. A copy.
 * @throws {Error} If the TLV is malformed, DO 73 or DO C5 is missing, or C5 is shorter than 60 bytes.
 */
export function parseSlotFingerprint(applicationRelatedData: Buffer, slot: KeySlot): Buffer {
  const content = findTlvValue(applicationRelatedData, DATA_OBJECT_TAG.APPLICATION_RELATED) ?? applicationRelatedData;
  const discretionary = findTlvValue(content, DATA_OBJECT_TAG.DISCRETIONARY);
  if (discretionary === undefined) {
    throw new Error(OPENPGP_MESSAGES.noDiscretionaryData);
  }
  const fingerprints = findTlvValue(discretionary, DATA_OBJECT_TAG.FINGERPRINTS);
  // GnuPG accepts 60 bytes or more (newer firmware may append more fingerprints): signature, decryption, authentication.
  if (fingerprints === undefined || fingerprints.length < FINGERPRINTS_LENGTH) {
    throw new Error(OPENPGP_MESSAGES.noFingerprints);
  }
  const { fingerprintOffset } = KEY_SLOT[slot];
  return Buffer.from(fingerprints.subarray(fingerprintOffset, fingerprintOffset + FINGERPRINT_LENGTH));
}
