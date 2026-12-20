import { it, expect, describe } from 'vitest';
import { secp256k1 } from '@noble/curves/secp256k1.js';
import { CRYPTO_MESSAGES } from '#src/core/crypto/crypto.messages.ts';
import { BITCOIN_NETWORK } from '#src/shared/bitcoin/bitcoin.constants.ts';
import { p2wpkhScript, p2wpkhAddress } from '#src/core/crypto/bitcoin-address.ts';
import { fakeBitcoinNetwork, fakeCompressedPublicKey } from '#src/testing/faker.ts';

/** BIP-84 test vector: the public key of `m/84'/0'/0'/0/0` for the mnemonic `abandon` ×11 `about`. */
const BIP84_PUBLIC_KEY = Buffer.from('0330d54fd0dd420a6e5f8d3624f5f3482cae350f79d5f0753bf5beef9c2d91af3c', 'hex');

/** BIP-84 test vector: the first receive address of that mnemonic. */
const BIP84_ADDRESS = 'bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu';

describe('p2wpkhAddress', () => {
  it('derives the BIP-84 test vector address', () => {
    expect(p2wpkhAddress(BIP84_PUBLIC_KEY, BITCOIN_NETWORK.MAINNET)).toBe(BIP84_ADDRESS);
  });

  it('uses tb1q on signet', () => {
    expect(p2wpkhAddress(fakeCompressedPublicKey(), BITCOIN_NETWORK.SIGNET)).toStartWith('tb1q');
  });

  it('gives the same address for the compressed and uncompressed point', () => {
    const compressed = fakeCompressedPublicKey();
    const uncompressed = Buffer.from(secp256k1.Point.fromBytes(compressed).toBytes(false));
    const network = fakeBitcoinNetwork();

    expect(p2wpkhAddress(uncompressed, network)).toBe(p2wpkhAddress(compressed, network));
  });

  it('refuses a point that is not on secp256k1', () => {
    const offCurve = Buffer.concat([Buffer.from([0x02]), Buffer.alloc(32, 0xff)]);

    expect(() => p2wpkhAddress(offCurve, fakeBitcoinNetwork())).toThrow(CRYPTO_MESSAGES.notOnCurve);
  });
});

describe('p2wpkhScript', () => {
  it('is OP_0 and the 20-byte key hash', () => {
    const script = p2wpkhScript(fakeCompressedPublicKey());

    expect(script).toHaveLength(22);
    expect(Buffer.from(script.subarray(0, 2)).toString('hex')).toBe('0014');
  });
});
