import { fakeBytes } from '#src/testing/faker.ts';
import { hexBytes } from '#src/testing/hex-bytes.ts';

/**
 * Encodes a BER length in the shortest form that fits: short, `81 LL` or `82 LL LL`.
 *
 * @param {number} length - The value length, 0 to 65535.
 *
 * @returns {Buffer} The length bytes.
 */
function berLength(length: number): Buffer {
  if (length < 0x80) {
    return Buffer.from([length]);
  }
  return length <= 0xff ? Buffer.from([0x81, length]) : Buffer.from([0x82, length >> 8, length & 0xff]);
}

/**
 * Encodes one TLV element.
 *
 * @param {string} tag - The tag bytes as hex, e.g. `5F 52`.
 * @param {Buffer} value - The value, at most 65535 bytes.
 *
 * @returns {Buffer} Tag, length and value.
 */
function tlv(tag: string, value: Buffer): Buffer {
  return Buffer.concat([hexBytes(tag), berLength(value.length), value]);
}

/**
 * The value of DO 6E as a YubiKey 5 (firmware 5.2 or later) returns it: AID (4F), historical bytes (5F 52), general
 * feature management (7F 74), then the discretionary data objects (73) holding C0 to C6, CD, DE, 7F 66 and D6 to D8.
 * Every value but the fingerprints is random.
 *
 * @param {Buffer} fingerprints - The value of DO C5 (60 bytes on a real card: signature, decryption, authentication).
 *
 * @returns {Buffer} The content of DO 6E, without the 6E tag and length.
 */
export function applicationRelatedContent(fingerprints: Buffer): Buffer {
  const discretionary = Buffer.concat([
    tlv('C0', fakeBytes(10)),
    tlv('C1', fakeBytes(6)),
    tlv('C2', fakeBytes(6)),
    tlv('C3', fakeBytes(6)),
    tlv('C4', fakeBytes(7)),
    tlv('C5', fingerprints),
    tlv('C6', fakeBytes(60)),
    tlv('CD', fakeBytes(12)),
    tlv('DE', fakeBytes(6)),
    tlv('7F 66', fakeBytes(8)),
    tlv('D6', fakeBytes(2)),
    tlv('D7', fakeBytes(2)),
    tlv('D8', fakeBytes(2)),
  ]);
  return Buffer.concat([
    tlv('4F', fakeBytes(16)),
    tlv('5F 52', fakeBytes(8)),
    tlv('7F 74', hexBytes('81 01 20')),
    tlv('73', discretionary),
  ]);
}

/**
 * The GET DATA 6E response of a YubiKey 5, without the status word: {@link applicationRelatedContent} wrapped in the
 * 6E tag with a two-byte length (`6E 82 LL LL`), as the card sends it.
 *
 * @param {Buffer} fingerprints - The value of DO C5.
 *
 * @returns {Buffer} The whole 6E data object.
 */
export function applicationRelatedData(fingerprints: Buffer): Buffer {
  const content = applicationRelatedContent(fingerprints);
  return Buffer.concat([hexBytes('6E 82'), Buffer.from([content.length >> 8, content.length & 0xff]), content]);
}
