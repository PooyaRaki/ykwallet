import { findTlvValue } from '../apdu/ber-tlv.ts';
import { parseWith } from '../utils/validation.ts';
import type { FirmwareVersion, KdfParameters, TouchPolicy } from '../types/card.types.ts';
import { KDF_TAG, KDF_ALGORITHM, TOUCH_POLICY_BY_UIF } from './card.constants.ts';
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
 * Decodes a non-empty KDF-DO.
 *
 * @param kdfDo - KDF-DO content (a flat TLV sequence starting with tag 81).
 * @returns The KDF parameters.
 * @throws If the KDF-DO is malformed or describes anything but none or iterated-salted S2K with SHA-256/512.
 */
function decodeKdfDo(kdfDo: Buffer): KdfParameters {
  const algorithm = findTlvValue(kdfDo, KDF_TAG.ALGORITHM);
  if (isSingleByte(algorithm, KDF_ALGORITHM.NONE)) {
    return KDF_NONE;
  }
  if (!isSingleByte(algorithm, KDF_ALGORITHM.ITERATED_SALTED_S2K)) {
    throw new Error('KDF algorithm is not iterated-salted S2K');
  }
  const fields = {
    hashAlgorithm: findTlvValue(kdfDo, KDF_TAG.HASH_ALGORITHM),
    iterationCount: findTlvValue(kdfDo, KDF_TAG.ITERATION_COUNT),
    pw1Salt: findTlvValue(kdfDo, KDF_TAG.PW1_SALT),
  };
  return { kind: 'iterated-salted-s2k', ...parseWith(iteratedSaltedS2kSchema, fields, 'KDF-DO') };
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
 * Decodes whether PW1 stays valid for several signatures.
 *
 * @param pwStatus - Value of DO C4.
 * @returns True if one VERIFY allows multiple PSO:CDS.
 * @throws If the first byte is missing or not 00/01.
 */
export function parsePinValidForMultipleSignatures(pwStatus: Buffer): boolean {
  return parseWith(pwStatusSchema, pwStatus, 'PW status');
}

/**
 * Decodes the KDF-DO.
 *
 * @param kdfDo - Value of DO F9, or `undefined` if the card does not have it.
 * @returns `none` for an absent, empty or `81 01 00` KDF-DO, else the iterated-salted S2K parameters.
 * @throws "unsupported KDF" for anything else.
 */
export function parseKdfDo(kdfDo: Buffer | undefined): KdfParameters {
  if (kdfDo === undefined || kdfDo.length === 0) {
    return KDF_NONE;
  }
  try {
    return decodeKdfDo(kdfDo);
  } catch (cause) {
    throw new Error('Card uses an unsupported KDF (KDF-DO not understood)', { cause });
  }
}
