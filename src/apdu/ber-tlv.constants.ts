/** BER-TLV tag and length encoding masks. */
export const BER = {
  /** Set on the first length byte when the long form is used. */
  LONG_FORM: 0x80,
  /** Number of subsequent length bytes in the long form. */
  LENGTH_MASK: 0x7f,
  /** Most subsequent length bytes accepted; OpenPGP never needs more than two (lengths up to 65535). */
  MAX_LENGTH_BYTES: 2,
  /** Tag number bits of the first tag byte; all set (1F) means the tag continues in the next byte. */
  TAG_NUMBER_MASK: 0x1f,
  /** Set on a subsequent tag byte when yet another tag byte follows. */
  MORE_TAG_BYTES: 0x80,
  /** Most tag bytes accepted; OpenPGP tags are one or two bytes (e.g. 5F 52, 7F 74). */
  MAX_TAG_BYTES: 2,
} as const;
