import type { Hex } from 'viem';

/** The two scalars of an ECDSA signature, as 32-byte hex strings without a `0x` prefix. */
export interface SignatureScalars {
  /** The `r` scalar. */
  readonly r: string;
  /** The `s` scalar. */
  readonly s: string;
}

/** A 65-byte Ethereum signature (r‖s‖v) together with the address that produced it. */
export interface SignedHash {
  /** Address derived from the YubiKey's signature public key. */
  readonly signer: Hex;
  /** Signature that recovers to `signer`. */
  readonly signature: Hex;
}
