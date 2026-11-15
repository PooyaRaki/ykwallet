import type { Address } from 'viem';
import { publicKeyToAddress } from 'viem/accounts';
import { bufferToHex } from '#src/shared/encoding/hex.ts';

/**
 * Gives the Ethereum address of a public key, as setup and the fake cards compute it.
 *
 * @param {Buffer} publicKey - The 65-byte uncompressed secp256k1 public key (0x04 prefix).
 *
 * @returns {Address} The EIP-55 checksummed address.
 */
export function addressOf(publicKey: Buffer): Address {
  return publicKeyToAddress(bufferToHex(publicKey));
}
