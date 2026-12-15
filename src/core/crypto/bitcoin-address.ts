import { secp256k1 } from '@noble/curves/secp256k1.js';
import type { BTC_NETWORK } from '@scure/btc-signer/utils.js';
import { p2wpkh, NETWORK, TEST_NETWORK } from '@scure/btc-signer';
import { CRYPTO_MESSAGES } from '#src/core/crypto/crypto.messages.ts';
import type { BitcoinNetwork } from '#src/shared/bitcoin/bitcoin.types.ts';
import { BITCOIN_NETWORK } from '#src/shared/bitcoin/bitcoin.constants.ts';

/**
 * The address parameters of a network, as `@scure/btc-signer` takes them.
 *
 * @param {BitcoinNetwork} network - The network ykwallet works on.
 *
 * @returns {BTC_NETWORK} `NETWORK` for mainnet, `TEST_NETWORK` for signet.
 */
export function btcNetworkOf(network: BitcoinNetwork): BTC_NETWORK {
  return network === BITCOIN_NETWORK.MAINNET ? NETWORK : TEST_NETWORK;
}

/**
 * Compresses a secp256k1 public key, checking that it is a point of the curve.
 *
 * @param {Buffer} publicKey - 33 (compressed) or 65 (uncompressed) bytes.
 *
 * @returns {Uint8Array} The 33-byte compressed point.
 * @throws {Error} If the bytes are not a point of secp256k1.
 */
export function compressPublicKey(publicKey: Buffer): Uint8Array {
  try {
    return secp256k1.Point.fromBytes(publicKey).toBytes(true);
  } catch (error) {
    throw new Error(CRYPTO_MESSAGES.notOnCurve, { cause: error });
  }
}

/**
 * The output script that pays a key by native SegWit (P2WPKH).
 *
 * @param {Buffer} publicKey - 33 or 65 bytes; compressed before hashing, as SegWit requires.
 *
 * @returns {Uint8Array} 22 bytes: `OP_0`, a 20-byte push, the HASH160 of the compressed key.
 * @throws {Error} If the bytes are not a point of secp256k1.
 */
export function p2wpkhScript(publicKey: Buffer): Uint8Array {
  return p2wpkh(compressPublicKey(publicKey)).script;
}

/**
 * The native SegWit (P2WPKH) address of a key.
 *
 * @param {Buffer} publicKey - 33 or 65 bytes; compressed before hashing, as SegWit requires.
 * @param {BitcoinNetwork} network - Which network's prefix to use (`bc` or `tb`).
 *
 * @returns {string} The bech32 address, `bc1q…` or `tb1q…`.
 * @throws {Error} If the bytes are not a point of secp256k1.
 */
export function p2wpkhAddress(publicKey: Buffer, network: BitcoinNetwork): string {
  const { address } = p2wpkh(compressPublicKey(publicKey), btcNetworkOf(network));
  if (address === undefined) {
    throw new Error(CRYPTO_MESSAGES.notOnCurve);
  }
  return address;
}
