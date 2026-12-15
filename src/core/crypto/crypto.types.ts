import type { SealedSecret } from '#src/shared/secrets/sealed-secret.ts';

/** A BIP-32 node: a private key and its chain code. The holder zeroes both buffers once the node is used. */
export interface ExtendedKey {
  readonly key: Buffer;
  readonly chainCode: Buffer;
}

/** HMAC-SHA512 of data under a key: the 64-byte digest, which the caller zeroes (OpenSSL's in production). */
export type HmacSha512 = (key: Uint8Array | string, data: Uint8Array) => Buffer;

/** How a secp256k1 public key is serialised: 33 bytes (`02`/`03` and x) or 65 bytes (`04`, x and y). */
export type PublicKeyFormat = 'compressed' | 'uncompressed';

/** A signing key derived from a mnemonic. */
export interface DerivedKey {
  /** The 32-byte private key, sealed. The owner must destroy it. */
  key: SealedSecret;
  /** The 65-byte uncompressed public key (0x04 prefix). */
  publicKey: Buffer;
}

/** The two keys one mnemonic gives: Ethereum (`m/44'/60'/0'/0/0`) and Bitcoin (`m/84'/0'/0'/0/0`). */
export interface DerivedKeys {
  readonly ethereum: DerivedKey;
  readonly bitcoin: DerivedKey;
}

/** The two scalars of an ECDSA signature, as 32-byte hex strings without a `0x` prefix. */
export interface SignatureScalars {
  /** The `r` scalar. */
  readonly r: string;
  /** The `s` scalar. */
  readonly s: string;
}
