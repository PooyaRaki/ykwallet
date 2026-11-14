import { describe, expect, test as it } from 'bun:test';
import type { Hex } from 'viem';
import { secp256k1 } from '@noble/curves/secp256k1';
import { publicKeyToAddress } from 'viem/accounts';
import { recoverAddress } from 'viem';
import type { Transmit } from '../types/apdu.types.ts';
import { signSafeTxHash } from './safe-signer.ts';

function hex(value: string): Buffer {
  return Buffer.from(value.replaceAll(' ', ''), 'hex');
}

const privateKey = Buffer.alloc(32, 0x11);
const publicKey = Buffer.from(secp256k1.getPublicKey(privateKey, false));
const hash: Hex = `0x${'ab'.repeat(32)}`;

/**
 * Builds a fake YubiKey (firmware 5.7.2, KDF off) that signs with `privateKey`.
 *
 * @returns The transmit function and the APDU headers (CLA INS P1 P2) it received, in order.
 */
function fakeYubiKey(): { transmit: Transmit; headers: string[] } {
  const headers: string[] = [];
  const signature = Buffer.from(secp256k1.sign(hex(hash.slice(2)), privateKey).toCompactRawBytes());
  const responses = new Map<string, Buffer>([
    ['00A40400', hex('90 00')],
    ['00478100', Buffer.concat([hex('7F 49 43 86 41'), publicKey, hex('90 00')])],
    ['00CA004F', hex('D2 76 00 01 24 01 03 04 00 06 1A 2B 3C 4D 00 00 90 00')],
    ['00F10000', hex('05 07 02 90 00')],
    ['00CA00D6', hex('02 20 90 00')],
    ['00CA00C4', hex('00 7F 7F 7F 03 00 03 90 00')],
    ['00CA00F9', hex('81 01 00 90 00')],
    ['00200081', hex('90 00')],
    ['002A9E9A', Buffer.concat([signature, hex('90 00')])],
  ]);
  const transmit: Transmit = (apdu) => {
    const header = apdu.subarray(0, 4).toString('hex').toUpperCase();
    headers.push(header);
    const response = responses.get(header);
    return response === undefined ? Promise.reject(new Error(`unexpected ${header}`)) : Promise.resolve(response);
  };
  return { transmit, headers };
}

describe('Safe hash signing', () => {
  it('reads the card info, verifies the PIN and returns a signature that recovers to the card key', async () => {
    const { transmit, headers } = fakeYubiKey();
    const events: string[] = [];
    const result = await signSafeTxHash({
      transmit,
      hash,
      pin: '123456',
      observer: {
        onSignerResolved: (signer) => events.push(`signer ${signer}`),
        onAwaitingTouch: () => events.push('touch'),
      },
    });
    const address = publicKeyToAddress(`0x${publicKey.toString('hex')}`);
    expect(result.signer).toBe(address);
    expect(await recoverAddress({ hash, signature: result.signature })).toBe(address);
    expect(events).toEqual([`signer ${address}`, 'touch']);
    expect(headers).toEqual([
      '00A40400',
      '00478100',
      '00CA004F',
      '00F10000',
      '00CA00D6',
      '00CA00C4',
      '00CA00F9',
      '00200081',
      '002A9E9A',
    ]);
  });
});
