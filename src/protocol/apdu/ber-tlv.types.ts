/** A decoded BER-TLV length field. */
export interface BerLength {
  /** Number of bytes in the value. */
  readonly valueLength: number;
  /** Offset at which the value starts. */
  readonly valueOffset: number;
}

/** A decoded BER-TLV tag field. */
export interface BerTag {
  /** The tag bytes as one big-endian number, e.g. 0x5F52. */
  readonly tag: number;
  /** Offset at which the length field starts. */
  readonly lengthOffset: number;
}

/** A single decoded BER-TLV element. */
export interface TlvElement {
  /** The tag bytes as one big-endian number: 0x73 for a one-byte tag, 0x5F52 for a two-byte one. */
  readonly tag: number;
  /** Value bytes. */
  readonly value: Buffer;
  /** Offset just past the end of this element. */
  readonly endOffset: number;
}
