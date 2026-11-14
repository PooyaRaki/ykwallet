import { readByte } from '../utils/bytes.ts';
import { BITS_PER_BYTE } from '../utils/encoding.constants.ts';
import type { BerLength, TlvElement } from '../types/ber-tlv.types.ts';

/** BER-TLV length encoding masks. */
const BER = {
  /** Set on the first length byte when the long form is used. */
  LONG_FORM: 0x80,
  /** Number of subsequent length bytes in the long form. */
  LENGTH_MASK: 0x7f,
  /** Most subsequent length bytes accepted; OpenPGP never needs more than two (lengths up to 65535). */
  MAX_LENGTH_BYTES: 2,
} as const;

/**
 * Reads a big-endian unsigned integer of `byteCount` bytes.
 *
 * @param buffer - Source buffer.
 * @param offset - Offset of the first byte.
 * @param byteCount - Number of bytes to read.
 * @returns The integer value.
 */
function readUnsigned(buffer: Buffer, offset: number, byteCount: number): number {
  let value = 0;
  for (let index = 0; index < byteCount; index += 1) {
    value = (value << BITS_PER_BYTE) | readByte(buffer, offset + index);
  }
  return value;
}

/**
 * Decodes the single-byte-tag TLV element starting at `offset`.
 *
 * @param buffer - Source buffer.
 * @param offset - Offset of the tag byte.
 * @returns The decoded element.
 * @throws If the value runs past the end of the buffer.
 */
function readTlvElement(buffer: Buffer, offset: number): TlvElement {
  const tag = readByte(buffer, offset);
  const { valueLength, valueOffset } = readBerLength(buffer, offset + 1);
  const endOffset = valueOffset + valueLength;
  if (endOffset > buffer.length) {
    throw new Error('Truncated TLV element in card response');
  }
  return { tag, value: buffer.subarray(valueOffset, endOffset), endOffset };
}

/**
 * Decodes a BER-TLV length field (short or long form).
 *
 * @param buffer - Source buffer.
 * @param offset - Offset of the first length byte.
 * @returns The value length (never negative) and the offset at which the value starts.
 * @throws If the length is truncated, uses the indefinite form, or needs more than two length bytes.
 */
export function readBerLength(buffer: Buffer, offset: number): BerLength {
  const firstByte = readByte(buffer, offset);
  if ((firstByte & BER.LONG_FORM) === 0) {
    return { valueLength: firstByte, valueOffset: offset + 1 };
  }
  const lengthByteCount = firstByte & BER.LENGTH_MASK;
  if (lengthByteCount === 0) {
    throw new Error('Unsupported indefinite BER length in card response');
  }
  if (lengthByteCount > BER.MAX_LENGTH_BYTES) {
    throw new Error('BER length too long in card response');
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
 * end offset at or before its start today. The check stays so that a future change to the parsing (multi-byte tags,
 * another length form) can never turn a hostile card response into an endless loop.
 *
 * @param previousOffset - Offset the step started at.
 * @param nextOffset - Offset the step ended at.
 * @throws If `nextOffset` does not strictly exceed `previousOffset`.
 */
export function assertProgress(previousOffset: number, nextOffset: number): void {
  if (!(nextOffset > previousOffset)) {
    throw new Error('Malformed TLV in card response (no progress)');
  }
}

/**
 * Finds the value of the first element with the given single-byte tag in a flat TLV sequence.
 *
 * @param buffer - Source buffer.
 * @param tag - Tag to look for.
 * @param startOffset - Offset of the first element.
 * @returns The element's value, or `undefined` if no element has that tag.
 * @throws If an element is truncated or malformed.
 */
export function findTlvValue(buffer: Buffer, tag: number, startOffset = 0): Buffer | undefined {
  let offset = startOffset;
  while (offset < buffer.length) {
    const element = readTlvElement(buffer, offset);
    if (element.tag === tag) {
      return element.value;
    }
    assertProgress(offset, element.endOffset);
    offset = element.endOffset;
  }
  return undefined;
}

/**
 * Decodes every element of a flat single-byte-tag TLV sequence, in order.
 *
 * @param buffer - Source buffer.
 * @returns The elements.
 * @throws If an element is truncated or malformed.
 */
export function readTlvSequence(buffer: Buffer): TlvElement[] {
  const elements: TlvElement[] = [];
  let offset = 0;
  while (offset < buffer.length) {
    const element = readTlvElement(buffer, offset);
    assertProgress(offset, element.endOffset);
    elements.push(element);
    offset = element.endOffset;
  }
  return elements;
}
