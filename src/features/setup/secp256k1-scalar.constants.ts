/** Bytes of a secp256k1 scalar (a private key), big-endian. */
export const SCALAR_BYTES = 32;

/** Mask of the low 8 bits of a byte-wise sum or difference. */
export const BYTE_MASK = 0xff;

/** Order of secp256k1, big-endian: BIP-32 private keys are added modulo it. */
export const SECP256K1_ORDER_BYTES: Buffer = Buffer.from(
  'fffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141',
  'hex',
);

/** Shown when a BIP-32 step lands on an invalid key, which happens with a probability below 2^-127. */
export const INVALID_DERIVED_KEY_MESSAGE = 'The derived key is not a valid secp256k1 key; run setup again';
