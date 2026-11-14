import { readTlvSequence } from '../apdu/ber-tlv.ts';
import { formatTag } from '../utils/hex.ts';
import { parseWith } from '../utils/validation.ts';
import type { FirmwareVersion, KdfParameters, PwStatus, TouchPolicy } from '../types/card.types.ts';
import {
  KDF_TAG,
  KDF_ALGORITHM,
  KDF_DO_TAGS,
  TOUCH_POLICY_BY_UIF,
  MAX_KDF_ITERATION_OCTETS,
} from './card.constants.ts';
import { aidSerialSchema, pwStatusSchema, firmwareVersionSchema, iteratedSaltedS2kSchema } from './openpgp.schemas.ts';

/** KDF parameters of a card without KDF. */
const KDF_NONE: KdfParameters = { kind: 'none' };

/**
 * Checks whether a TLV value is the single byte `expected`.
 *
 * @param value - TLV value, or `undefined` if the tag was absent.
 * @param expected - Expected byte.
 * @returns True if `value` is exactly one byte equal to `expected`.
 */
function isSingleByte(value: Buffer | undefined, expected: number): boolean {
  return value?.length === 1 && value.at(0) === expected;
}

/**
 * Splits a KDF-DO into its fields by tag, refusing a repeated tag or one the specification does not define.
 *
 * @param kdfDo - KDF-DO content (a flat TLV sequence).
 * @returns The value of each tag.
 * @throws If the TLV is malformed, a tag repeats or a tag is not in `KDF_DO_TAGS`.
 */
function kdfDoFields(kdfDo: Buffer): ReadonlyMap<number, Buffer> {
  const fields = new Map<number, Buffer>();
  for (const { tag, value } of readTlvSequence(kdfDo)) {
    if (!KDF_DO_TAGS.has(tag)) {
      throw new Error(`KDF-DO has unexpected tag ${formatTag(tag)}`);
    }
    if (fields.has(tag)) {
      throw new Error(`KDF-DO repeats tag ${formatTag(tag)}`);
    }
    fields.set(tag, value);
  }
  return fields;
}

/**
 * Decodes a non-empty KDF-DO.
 *
 * @param kdfDo - KDF-DO content (a flat TLV sequence starting with tag 81).
 * @returns The KDF parameters.
 * @throws If the KDF-DO is malformed, repeats a tag, has an unknown tag, or describes anything but none or
 * iterated-salted S2K with SHA-256/512.
 */
function decodeKdfDo(kdfDo: Buffer): KdfParameters {
  const tlv = kdfDoFields(kdfDo);
  const algorithm = tlv.get(KDF_TAG.ALGORITHM);
  if (isSingleByte(algorithm, KDF_ALGORITHM.NONE)) {
    return KDF_NONE;
  }
  if (!isSingleByte(algorithm, KDF_ALGORITHM.ITERATED_SALTED_S2K)) {
    throw new Error('KDF algorithm is not iterated-salted S2K');
  }
  const fields = {
    hashAlgorithm: tlv.get(KDF_TAG.HASH_ALGORITHM),
    iterationCount: tlv.get(KDF_TAG.ITERATION_COUNT),
    pw1Salt: tlv.get(KDF_TAG.PW1_SALT),
  };
  return { kind: 'iterated-salted-s2k', ...parseWith(iteratedSaltedS2kSchema, fields, 'KDF-DO') };
}

/**
 * Refuses a KDF whose iteration count would make the S2K hash an unreasonable amount of data.
 *
 * @param kdf - Decoded KDF parameters.
 * @returns The same parameters.
 * @throws "KDF iteration count too large" if the count exceeds `MAX_KDF_ITERATION_OCTETS`.
 */
function assertIterationCountWithinCap(kdf: KdfParameters): KdfParameters {
  if (kdf.kind === 'iterated-salted-s2k' && kdf.iterationCount > MAX_KDF_ITERATION_OCTETS) {
    throw new Error(`KDF iteration count too large (${kdf.iterationCount} > ${MAX_KDF_ITERATION_OCTETS} octets)`);
  }
  return kdf;
}

/**
 * Extracts the card serial number from the application identifier.
 *
 * @param aid - Value of DO 4F.
 * @returns The serial as 8 upper-case hex digits.
 * @throws If the AID is not a 16-byte OpenPGP AID.
 */
export function parseSerial(aid: Buffer): string {
  return parseWith(aidSerialSchema, aid, 'AID');
}

/**
 * Decodes the Yubico GET VERSION response.
 *
 * @param version - Response data.
 * @returns The firmware version.
 * @throws If the response is not exactly 3 bytes.
 */
export function parseFirmwareVersion(version: Buffer): FirmwareVersion {
  return parseWith(firmwareVersionSchema, version, 'firmware version');
}

/**
 * Decodes the touch policy of the signature key from its UIF data object.
 *
 * @param uif - Value of DO D6, or `undefined` if the card rejected the read.
 * @returns The touch policy, or `unknown` if the read failed or the value is not recognised.
 */
export function parseTouchPolicy(uif: Buffer | undefined): TouchPolicy {
  const policyByte = uif?.at(0);
  return policyByte === undefined ? 'unknown' : (TOUCH_POLICY_BY_UIF[policyByte] ?? 'unknown');
}

/**
 * Decodes the PW status bytes: whether PW1 stays valid for several signatures, and the remaining PW1 tries.
 *
 * @param pwStatus - Value of DO C4.
 * @returns The PW1 validity (byte 0) and retry counter (byte 4).
 * @throws If the value is not 7 bytes or the first byte is not 00/01.
 */
export function parsePwStatus(pwStatus: Buffer): PwStatus {
  return parseWith(pwStatusSchema, pwStatus, 'PW status');
}

/**
 * Decodes the KDF-DO.
 *
 * @param kdfDo - Value of DO F9, or `undefined` if the card does not have it.
 * @returns `none` for an absent, empty or `81 01 00` KDF-DO, else the iterated-salted S2K parameters.
 * @throws "unsupported KDF" for anything else (including a repeated or unknown tag), and "KDF iteration count too
 * large" above `MAX_KDF_ITERATION_OCTETS`.
 */
export function parseKdfDo(kdfDo: Buffer | undefined): KdfParameters {
  if (kdfDo === undefined || kdfDo.length === 0) {
    return KDF_NONE;
  }
  let kdf: KdfParameters;
  try {
    kdf = decodeKdfDo(kdfDo);
  } catch (cause) {
    throw new Error('Card uses an unsupported KDF (KDF-DO not understood)', { cause });
  }
  return assertIterationCountWithinCap(kdf);
}
