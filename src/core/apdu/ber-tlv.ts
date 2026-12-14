import { BER } from '#src/core/apdu/apdu.constants.ts';
import { readByte } from '#src/shared/encoding/bytes.ts';
import { APDU_MESSAGES } from '#src/core/apdu/apdu.messages.ts';
import { BITS_PER_BYTE } from '#src/shared/encoding/encoding.constants.ts';
import type { BerTag, BerLength, TlvElement } from '#src/core/apdu/apdu.types.ts';

/**
 * Reads a big-endian unsigned integer of `byteCount` bytes.
 *
 * @param {Buffer} buffer - The bytes to read from.
 * @param {number} offset - Index of the most significant byte.
 * @param {number} byteCount - Number of bytes to combine (at most `BER.MAX_LENGTH_BYTES`).
 *
 * @returns {number} The decoded integer.
 * @throws {Error} If the integer runs past the end of the buffer.
 */
function readUnsigned(buffer: Buffer, offset: number, byteCount: number): number {
  let value = 0;
  for (let index = 0; index < byteCount; index += 1) {
    value = (value << BITS_PER_BYTE) | readByte(buffer, offset + index);
  }
  return value;
}

/**
 * Reads one byte after the first of a multi-byte tag.
 *
 * @param {Buffer} buffer - The bytes holding the tag field.
 * @param {number} tagOffset - Index of the tag's first byte.
 * @param {number} byteOffset - Index of the byte to read.
 *
 * @returns {number} The byte (0 to 255).
 * @throws {Error} If the tag would grow past `BER.MAX_TAG_BYTES`, or the buffer ends first.
 */
function readSubsequentTagByte(buffer: Buffer, tagOffset: number, byteOffset: number): number {
  if (byteOffset - tagOffset >= BER.MAX_TAG_BYTES) {
    throw new Error(APDU_MESSAGES.tagTooLong);
  }
  return readByte(buffer, byteOffset);
}

/**
 * Decodes a BER tag field: one byte, or more when the first byte's tag number bits are all set (1F) and, after it,
 * for as long as a byte has bit 8 set.
 *
 * @param {Buffer} buffer - The bytes holding the tag field.
 * @param {number} offset - Index of the first tag byte.
 *
 * @returns {BerTag} The tag as one big-endian number, and the offset at which the length field starts.
 * @throws {Error} If the tag is truncated or longer than `BER.MAX_TAG_BYTES`.
 */
function readBerTag(buffer: Buffer, offset: number): BerTag {
  let tag = readByte(buffer, offset);
  let nextOffset = offset + 1;
  let hasMoreTagBytes = (tag & BER.TAG_NUMBER_MASK) === BER.TAG_NUMBER_MASK;
  while (hasMoreTagBytes) {
    const tagByte = readSubsequentTagByte(buffer, offset, nextOffset);
    tag = (tag << BITS_PER_BYTE) | tagByte;
    nextOffset += 1;
    hasMoreTagBytes = (tagByte & BER.MORE_TAG_BYTES) !== 0;
  }
  return { tag, lengthOffset: nextOffset };
}

/**
 * Decodes the TLV element starting at `offset`.
 *
 * @param {Buffer} buffer - The TLV sequence.
 * @param {number} offset - Index of the element's first tag byte.
 *
 * @returns {TlvElement} The tag, the value (a view into `buffer`), and the offset just past the element.
 * @throws {Error} If the tag or length is malformed, or the value runs past the end of the buffer.
 */
function readTlvElement(buffer: Buffer, offset: number): TlvElement {
  const { tag, lengthOffset } = readBerTag(buffer, offset);
  const { valueLength, valueOffset } = readBerLength(buffer, lengthOffset);
  const endOffset = valueOffset + valueLength;
  if (endOffset > buffer.length) {
    throw new Error(APDU_MESSAGES.truncatedElement);
  }
  return { tag, value: buffer.subarray(valueOffset, endOffset), endOffset };
}

/**
 * Walks a flat TLV sequence one element at a time, so a caller can stop early.
 *
 * @param {Buffer} buffer - The TLV sequence.
 *
 * @returns {Generator<TlvElement>} The elements in order.
 * @throws {Error} If an element is truncated or malformed.
 */
function* tlvElements(buffer: Buffer): Generator<TlvElement> {
  let offset = 0;
  while (offset < buffer.length) {
    const element = readTlvElement(buffer, offset);
    assertProgress(offset, element.endOffset);
    yield element;
    offset = element.endOffset;
  }
}

/**
 * Decodes a BER-TLV length field (short or long form).
 *
 * @param {Buffer} buffer - The bytes holding the length field.
 * @param {number} offset - Index of the first length byte.
 *
 * @returns {BerLength} The value length (never negative) and the offset at which the value starts.
 * @throws {Error} If the length is truncated, uses the indefinite form, or needs more than two length bytes.
 */
export function readBerLength(buffer: Buffer, offset: number): BerLength {
  const firstByte = readByte(buffer, offset);
  if ((firstByte & BER.LONG_FORM) === 0) {
    return { valueLength: firstByte, valueOffset: offset + 1 };
  }
  const lengthByteCount = firstByte & BER.LENGTH_MASK;
  if (lengthByteCount === 0) {
    throw new Error(APDU_MESSAGES.indefiniteLength);
  }
  if (lengthByteCount > BER.MAX_LENGTH_BYTES) {
    throw new Error(APDU_MESSAGES.lengthTooLong);
  }
  return {
    valueLength: readUnsigned(buffer, offset + 1, lengthByteCount),
    valueOffset: offset + 1 + lengthByteCount,
  };
}

/**
 * Guards a TLV walk against hostile lengths by requiring every step to move forward.
 *
 * Belt and braces: an element always spans at least its tag and length bytes, so `readTlvElement` cannot return an
 * end offset at or before its start today. The check stays so that a future change to the parsing (another tag or
 * length form) can never turn a hostile card response into an endless loop.
 *
 * @param {number} previousOffset - Where the current element started.
 * @param {number} nextOffset - Where the next element would start.
 *
 * @throws {Error} If `nextOffset` does not strictly exceed `previousOffset`.
 */
export function assertProgress(previousOffset: number, nextOffset: number): void {
  if (!(nextOffset > previousOffset)) {
    throw new Error(APDU_MESSAGES.noProgress);
  }
}

/**
 * Finds the value of the first element with the given tag in a flat TLV sequence. Elements after it are not read.
 *
 * @param {Buffer} buffer - The TLV sequence.
 * @param {number} tag - The tag to look for, as one big-endian number (e.g. 0x73 or 0x7F49).
 *
 * @returns {Buffer | undefined} The element's value, or `undefined` if no element has that tag.
 * @throws {Error} If an element before the match is truncated or malformed.
 */
export function findTlvValue(buffer: Buffer, tag: number): Buffer | undefined {
  for (const element of tlvElements(buffer)) {
    if (element.tag === tag) {
      return element.value;
    }
  }
  return undefined;
}

/**
 * Decodes every element of a flat TLV sequence, in order.
 *
 * @param {Buffer} buffer - The TLV sequence.
 *
 * @returns {TlvElement[]} Every element, in order.
 * @throws {Error} If an element is truncated or malformed.
 */
export function readTlvSequence(buffer: Buffer): TlvElement[] {
  return [...tlvElements(buffer)];
}
