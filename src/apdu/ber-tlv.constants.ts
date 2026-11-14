/** BER-TLV length encoding masks. */
export const BER = {
  /** Set on the first length byte when the long form is used. */
  LONG_FORM: 0x80,
  /** Number of subsequent length bytes in the long form. */
  LENGTH_MASK: 0x7f,
  /** Most subsequent length bytes accepted; OpenPGP never needs more than two (lengths up to 65535). */
  MAX_LENGTH_BYTES: 2,
} as const;
