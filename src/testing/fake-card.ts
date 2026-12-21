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
 * Builds the three fingerprints a fake card reports: the signature slot's (zero for an empty slot), then two random.
 *
 * @param {FakeCardOptions} options - Whether the slot is empty, and its fingerprint if given.
 *
 * @returns {Buffer} The 60 bytes of fingerprints.
 */
function fakeFingerprints(options: FakeCardOptions): Buffer {
  return Buffer.concat([
    options.emptySlot === true
      ? Buffer.alloc(FINGERPRINT_LENGTH)
      : (options.fingerprint ?? fakeBytes(FINGERPRINT_LENGTH)),
    fakeBytes(2 * FINGERPRINT_LENGTH),
  ]);
}

/**
 * Answers a PSO:CDS like the card would: once `beforeSign` settles (the touch), a signature over the digest.
 *
 * @param {Buffer} apdu - The PSO:CDS command APDU, holding the 32-byte digest.
 * @param {Buffer} signingKey - The private key the card signs with.
 * @param {FakeCardOptions['beforeSign']} beforeSign - Waited for before signing, if given.
 *
 * @returns {Promise<Buffer>} The 64-byte compact signature, then status 9000.
 */
function signReply(apdu: Buffer, signingKey: Buffer, beforeSign: FakeCardOptions['beforeSign']): Promise<Buffer> {
  const digest = Buffer.from(apdu.subarray(5, 5 + 32));
  const touched = beforeSign?.() ?? Promise.resolve();
  return touched.then(() =>
    Buffer.concat([Buffer.from(secp256k1.sign(digest, signingKey, { prehash: false })), hexBytes('90 00')]),
  );
}

/**
 * Answers GET DATA or PUT DATA of private-use DO 0103 like the card: refused until VERIFY PW1 mode 82 succeeded.
 *
 * @param {Buffer} apdu - The command APDU.
 * @param {string} header - Its header, upper-case hex.
 * @param {{ value: Buffer; unlocked: boolean }} configKey - The data object and whether the PIN unlocks it; written
 * in place by PUT DATA.
 *
 * @returns {Buffer} The data object and `9000`, `9000` after a write, or `6982` while locked.
 */
function configKeyReply(apdu: Buffer, header: string, configKey: { value: Buffer; unlocked: boolean }): Buffer {
  if (!configKey.unlocked) {
    return hexBytes('69 82');
  }
  if (header === '00CA0103') {
    return Buffer.concat([configKey.value, hexBytes('90 00')]);
  }
  configKey.value = Buffer.from(apdu.subarray(5, 5 + (apdu[4] ?? 0)));
  return hexBytes('90 00');
}

/**
 * Builds the fixed answers of a fake card, keyed by APDU header.
 *
 * @param {FakeCardOptions} options - The card settings.
 * @param {string} serial - The card serial, as hex.
 * @param {Buffer} publicKey - The uncompressed public key of the signature slot.
 * @param {Buffer} kdfDo - The encoded KDF data object.
 *
 * @returns {Map<string, Buffer>} Each header's response, status word included.
 */
function cardResponses(
  options: FakeCardOptions,
  serial: string,
  publicKey: Buffer,
  kdfDo: Buffer,
): Map<string, Buffer> {
  const pwStatus =
    options.pwStatus ?? `00 7F 7F 7F 03 00 ${(options.adminPinTries ?? 3).toString(16).padStart(2, '0')}`;
  return new Map<string, Buffer>([
    ['00A40400', hexBytes('90 00')],
    [
      '00478100',
      options.emptySlot === true
        ? hexBytes('6A 88')
        : Buffer.concat([hexBytes('7F 49 43 86 41'), publicKey, hexBytes('90 00')]),
    ],
    ['00CA004F', hexBytes(`D2 76 00 01 24 01 03 04 00 06 ${serial} 00 00 90 00`)],
    ['00F10000', hexBytes(`${options.firmware ?? '05 07 02'} 90 00`)],
    ['00CA006E', Buffer.concat([applicationRelatedData(fakeFingerprints(options)), hexBytes('90 00')])],
    ['00CA00D6', hexBytes(`${options.uif ?? '02 20'} 90 00`)],
    ['00CA00C4', hexBytes(`${pwStatus} 90 00`)],
    ['00CA00F9', Buffer.concat([kdfDo, hexBytes('90 00')])],
    ['00200081', hexBytes(options.verifyResponse ?? '90 00')],
    ['00200082', hexBytes(options.verifyResponse ?? '90 00')],
  ]);
}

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
  const kdfDo = options.kdfDo ?? createKdfDo(fakeBytes).encoded;
  const headers: string[] = [];
  const verifiedPins: Buffer[] = [];
  const responses = cardResponses(options, serial, publicKey, kdfDo);
  const configKey = { value: Buffer.from(options.configKeyDo ?? Buffer.alloc(0)), unlocked: false };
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
    if (header === '00200081' || header === '00200082') {
      verifiedPins.push(Buffer.from(apdu.subarray(5, 5 + (apdu[4] ?? 0))));
      configKey.unlocked ||= header === '00200082' && (options.verifyResponse ?? '90 00') === '90 00';
    } else if (header === '002A9E9A') {
      return signReply(apdu, options.signingKey ?? privateKey, options.beforeSign);
    } else if (header === '00CA0103' || header === '00DA0103') {
      return Promise.resolve(configKeyReply(apdu, header, configKey));
    }
    const response = responses.get(header);
    return response === undefined ? Promise.reject(new Error(`unexpected ${header}`)) : Promise.resolve(response);
  };
  return {
    transmit,
    headers,
    verifiedPins,
    address: publicKeyToAddress(`0x${publicKey.toString('hex')}`),
    serial,
    kdf: parseKdfDo(kdfDo),
    configKeyDo: (): Buffer => Buffer.from(configKey.value),
  };
}
