// Test double for a YubiKey's OpenPGP card. Only imported by tests.
import type { Hex } from 'viem';
import { secp256k1 } from '@noble/curves/secp256k1';
import { publicKeyToAddress } from 'viem/accounts';
import type { Transmit } from '../types/apdu.types.ts';

/** Settings of a fake card. */
export interface FakeCardOptions {
  /** Byte the 32-byte private key is filled with. */
  readonly keyByte?: number;
  /** Serial, 8 hex digits. */
  readonly serial?: string;
  /** Firmware version bytes (GET VERSION response), hex. */
  readonly firmware?: string;
  /** UIF (touch policy) response, hex. */
  readonly uif?: string;
  /** PW status response, hex. */
  readonly pwStatus?: string;
  /** VERIFY response, hex. */
  readonly verifyResponse?: string;
  /** Awaited before answering PSO:CDS (simulates the touch wait); a rejection fails the command. */
  readonly beforeSign?: () => Promise<void>;
}

/** A fake OpenPGP card. */
export interface FakeCard {
  readonly transmit: Transmit;
  /** APDU headers (CLA INS P1 P2, upper-case hex) received, in order. */
  readonly headers: string[];
  /** The data field of every VERIFY APDU, copied at the time it was received. */
  readonly verifiedPins: Buffer[];
  /** Address of the card's signature key. */
  readonly address: Hex;
}

/**
 * Decodes spaced hex.
 *
 * @param value - Hex, spaces allowed.
 * @returns The bytes.
 */
export function hex(value: string): Buffer {
  return Buffer.from(value.replaceAll(' ', ''), 'hex');
}

/**
 * Builds a fake YubiKey OpenPGP card (KDF off) that signs with a deterministic key.
 *
 * @param options - Card settings; defaults are firmware 5.7.2, touch fixed, PIN valid once.
 * @returns The fake card.
 */
export function fakeCard(options: FakeCardOptions = {}): FakeCard {
  const privateKey = Buffer.alloc(32, options.keyByte ?? 0x11);
  const publicKey = Buffer.from(secp256k1.getPublicKey(privateKey, false));
  const headers: string[] = [];
  const verifiedPins: Buffer[] = [];
  const responses = new Map<string, Buffer>([
    ['00A40400', hex('90 00')],
    ['00478100', Buffer.concat([hex('7F 49 43 86 41'), publicKey, hex('90 00')])],
    ['00CA004F', hex(`D2 76 00 01 24 01 03 04 00 06 ${options.serial ?? '1A2B3C4D'} 00 00 90 00`)],
    ['00F10000', hex(`${options.firmware ?? '05 07 02'} 90 00`)],
    ['00CA00D6', hex(`${options.uif ?? '02 20'} 90 00`)],
    ['00CA00C4', hex(`${options.pwStatus ?? '00 7F 7F 7F 03 00 03'} 90 00`)],
    ['00CA00F9', hex('81 01 00 90 00')],
    ['00200081', hex(options.verifyResponse ?? '90 00')],
  ]);
  const transmit: Transmit = (apdu) => {
    const header = apdu.subarray(0, 4).toString('hex').toUpperCase();
    headers.push(header);
    if (header === '00200081') {
      verifiedPins.push(Buffer.from(apdu.subarray(5, 5 + (apdu[4] ?? 0))));
    }
    if (header === '002A9E9A') {
      const digest = Buffer.from(apdu.subarray(5, 5 + 32));
      const touched = options.beforeSign?.() ?? Promise.resolve();
      return touched.then(() =>
        Buffer.concat([Buffer.from(secp256k1.sign(digest, privateKey).toCompactRawBytes()), hex('90 00')]),
      );
    }
    const response = responses.get(header);
    return response === undefined ? Promise.reject(new Error(`unexpected ${header}`)) : Promise.resolve(response);
  };
  return { transmit, headers, verifiedPins, address: publicKeyToAddress(`0x${publicKey.toString('hex')}`) };
}
