import type { Hex } from 'viem';
import { publicKeyToAddress } from 'viem/accounts';
import { hexBytes } from '#src/testing/hex-bytes.ts';
import { createKdfDo } from '#src/core/openpgp/kdf.ts';
import { secp256k1 } from '@noble/curves/secp256k1.js';
import { parseKdfDo } from '#src/core/openpgp/card-data.ts';
import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import { fakeBytes, fakeSerial } from '#src/testing/faker.ts';
import { FINGERPRINT_LENGTH } from '#src/core/openpgp/openpgp.constants.ts';
import type { FakeCard, FakeCardOptions } from '#src/testing/testing.types.ts';
import { applicationRelatedData } from '#src/testing/application-related-data.ts';

/**
 * Builds a fake YubiKey OpenPGP card that signs with a deterministic key.
 *
 * @param {FakeCardOptions} [options] - Card settings; defaults are a random key, serial and signature fingerprint,
 * firmware 5.7.2, touch fixed, PIN valid once, the KDF on, a key in the signature slot that also signs.
 *
 * @returns {FakeCard} The card's transmit function, what it recorded, its signer address and serial.
 */
export function fakeCard(options: FakeCardOptions = {}): FakeCard {
  const privateKey = options.privateKey ?? fakeBytes(32);
  const serial = options.serial ?? fakeSerial();
  const publicKey = Buffer.from(secp256k1.getPublicKey(privateKey, false));
  const fingerprints = Buffer.concat([
    options.emptySlot === true
      ? Buffer.alloc(FINGERPRINT_LENGTH)
      : (options.fingerprint ?? fakeBytes(FINGERPRINT_LENGTH)),
    fakeBytes(2 * FINGERPRINT_LENGTH),
  ]);
  const kdfDo = options.kdfDo ?? createKdfDo(fakeBytes).encoded;
  const adminTries = (options.adminPinTries ?? 3).toString(16).padStart(2, '0');
  const pwStatus = options.pwStatus ?? `00 7F 7F 7F 03 00 ${adminTries}`;
  const headers: string[] = [];
  const verifiedPins: Buffer[] = [];
  const responses = new Map<string, Buffer>([
    ['00A40400', hexBytes('90 00')],
    [
      '00478100',
      options.emptySlot === true
        ? hexBytes('6A 88')
        : Buffer.concat([hexBytes('7F 49 43 86 41'), publicKey, hexBytes('90 00')]),
    ],
    ['00CA004F', hexBytes(`D2 76 00 01 24 01 03 04 00 06 ${serial} 00 00 90 00`)],
    ['00F10000', hexBytes(`${options.firmware ?? '05 07 02'} 90 00`)],
    ['00CA006E', Buffer.concat([applicationRelatedData(fingerprints), hexBytes('90 00')])],
    ['00CA00D6', hexBytes(`${options.uif ?? '02 20'} 90 00`)],
    ['00CA00C4', hexBytes(`${pwStatus} 90 00`)],
    ['00CA00F9', Buffer.concat([kdfDo, hexBytes('90 00')])],
    ['00200081', hexBytes(options.verifyResponse ?? '90 00')],
  ]);
  /**
   * Answers one APDU like the card would, recording its header (and the PIN verifier for VERIFY).
   *
   * @param {Buffer} apdu - The command APDU.
   *
   * @returns {Promise<Buffer>} The scripted response, or a signature over the digest for PSO:CDS.
   */
  const transmit: Transmit = (apdu: Buffer): Promise<Buffer> => {
    const header = apdu.subarray(0, 4).toString('hex').toUpperCase();
    headers.push(header);
    if (header === '00200081') {
      verifiedPins.push(Buffer.from(apdu.subarray(5, 5 + (apdu[4] ?? 0))));
    } else if (header === '002A9E9A') {
      const digest = Buffer.from(apdu.subarray(5, 5 + 32));
      const touched = options.beforeSign?.() ?? Promise.resolve();
      return touched.then(() =>
        Buffer.concat([
          Buffer.from(secp256k1.sign(digest, options.signingKey ?? privateKey, { prehash: false })),
          hexBytes('90 00'),
        ]),
      );
    }
    const response = responses.get(header);
    return response === undefined ? Promise.reject(new Error(`unexpected ${header}`)) : Promise.resolve(response);
  };
  const address: Hex = publicKeyToAddress(`0x${publicKey.toString('hex')}`);
  return { transmit, headers, verifiedPins, address, serial, kdf: parseKdfDo(kdfDo) };
}
