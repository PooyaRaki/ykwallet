import { sha1 } from '@noble/hashes/legacy.js';
import { OPENPGP_MESSAGES } from '#src/protocol/openpgp/openpgp.messages.ts';
import {
  MAX_UINT32,
  PGP_V4_VERSION,
  SECP256K1_PGP_OID,
  FINGERPRINT_PREFIX,
  PGP_ALGORITHM_ECDSA,
  POINT_MPI_BIT_COUNT,
  CREATION_TIME_LENGTH,
  UNCOMPRESSED_POINT_BYTES,
} from '#src/protocol/openpgp/openpgp.constants.ts';

/**
 * Encodes a key creation time as OpenPGP stores it, in the key packet and in DO CE.
 *
 * @param {number} createdAt - Key creation time in Unix seconds (unsigned 32-bit).
 *
 * @returns {Buffer} The 4-byte big-endian time.
 * @throws {Error} If the time does not fit in 32 bits.
 */
export function encodeCreationTime(createdAt: number): Buffer {
  if (!Number.isInteger(createdAt) || createdAt < 0 || createdAt > MAX_UINT32) {
    throw new Error(OPENPGP_MESSAGES.invalidCreationTime);
  }
  const time = Buffer.alloc(CREATION_TIME_LENGTH);
  time.writeUInt32BE(createdAt);
  return time;
}

/**
 * Encodes the body of an OpenPGP v4 ECDSA public key packet for secp256k1.
 *
 * @param {Buffer} publicKey - The uncompressed point, 65 bytes starting with `04`.
 * @param {number} createdAt - Key creation time in Unix seconds (unsigned 32-bit).
 *
 * @returns {Buffer} The packet body: version, time, algorithm, curve OID, MPI bit count and the point.
 * @throws {Error} If the point is not 65 bytes or the time does not fit in 32 bits.
 */
export function encodePublicKeyPacket(publicKey: Buffer, createdAt: number): Buffer {
  if (publicKey.length !== UNCOMPRESSED_POINT_BYTES) {
    throw new Error(OPENPGP_MESSAGES.publicKeyLength);
  }
  return Buffer.concat([
    Buffer.from([PGP_V4_VERSION]),
    encodeCreationTime(createdAt),
    Buffer.from([PGP_ALGORITHM_ECDSA]),
    SECP256K1_PGP_OID,
    POINT_MPI_BIT_COUNT,
    publicKey,
  ]);
}

/**
 * Computes the OpenPGP v4 fingerprint of a secp256k1 key (SHA-1 over `99 ‖ length ‖ packet`).
 *
 * @param {Buffer} publicKey - The uncompressed point, 65 bytes starting with `04`.
 * @param {number} createdAt - Key creation time in Unix seconds (unsigned 32-bit).
 *
 * @returns {Buffer} The 20-byte fingerprint.
 * @throws {Error} If the point is not 65 bytes or the time does not fit in 32 bits.
 */
export function computeFingerprint(publicKey: Buffer, createdAt: number): Buffer {
  const packet = encodePublicKeyPacket(publicKey, createdAt);
  const length = Buffer.alloc(2);
  length.writeUInt16BE(packet.length);
  return Buffer.from(sha1(Buffer.concat([Buffer.from([FINGERPRINT_PREFIX]), length, packet])));
}
