/** A decoded BER-TLV length field. */
export interface BerLength {
  /** Number of bytes in the value. */
  readonly valueLength: number;
  /** Offset at which the value starts. */
  readonly valueOffset: number;
}

/** A single decoded single-byte-tag BER-TLV element. */
export interface TlvElement {
  /** Tag byte. */
  readonly tag: number;
  /** Value bytes. */
  readonly value: Buffer;
  /** Offset just past the end of this element. */
  readonly endOffset: number;
}
