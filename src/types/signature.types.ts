/** The two scalars of an ECDSA signature, as 32-byte hex strings without a `0x` prefix. */
export interface SignatureScalars {
  /** The `r` scalar. */
  readonly r: string;
  /** The `s` scalar. */
  readonly s: string;
}
