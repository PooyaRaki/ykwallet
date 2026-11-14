import type { Address } from 'viem';
import type { SealedSecret } from '#src/secrets/sealed-secret.ts';

/** The signing key derived from a mnemonic. */
export interface DerivedKey {
  /** The 32-byte private key, sealed. The owner must destroy it. */
  key: SealedSecret;
  /** The 65-byte uncompressed public key (0x04 prefix). */
  publicKey: Buffer;
  /** The EIP-55 checksummed Ethereum address of the public key. */
  address: Address;
}
