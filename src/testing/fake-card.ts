import { publicKeyToAddress } from 'viem/accounts';
import { hexBytes } from '#src/testing/hex-bytes.ts';
import { createKdfDo } from '#src/core/openpgp/kdf.ts';
import { secp256k1 } from '@noble/curves/secp256k1.js';
import { parseKdfDo } from '#src/core/openpgp/card-data.ts';
import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import { SECP256K1_N } from '#src/core/crypto/crypto.constants.ts';
import { FAKE_CARD_RESPONSE } from '#src/testing/testing.constants.ts';
import { fakeBytes, fakeScalar, fakeSerial } from '#src/testing/faker.ts';
import { applicationRelatedData } from '#src/testing/application-related-data.ts';
import { PW_STATUS_LAYOUT, FINGERPRINT_LENGTH } from '#src/core/openpgp/openpgp.constants.ts';
import type { FakeCard, PinScript, FakeCardMemory, FakeCardOptions } from '#src/testing/testing.types.ts';

/**
 * Builds the three fingerprints a fake card reports: the signature slot's (zero for an empty slot), the decryption
 * slot's (random), then the authentication slot's (zero for an empty slot).
 *
 * @param {FakeCardOptions} options - Whether the slots are empty, and the signature fingerprint if given.
 *
 * @returns {Buffer} The 60 bytes of fingerprints.
 */
function fakeFingerprints(options: FakeCardOptions): Buffer {
  return Buffer.concat([
    options.emptySlot === true
      ? Buffer.alloc(FINGERPRINT_LENGTH)
      : (options.fingerprint ?? fakeBytes(FINGERPRINT_LENGTH)),
    fakeBytes(FINGERPRINT_LENGTH),
    options.emptyAuthSlot === true ? Buffer.alloc(FINGERPRINT_LENGTH) : fakeBytes(FINGERPRINT_LENGTH),
  ]);
}

/**
 * Turns a compact signature into its high-S twin (`s` → `n - s`), which verifies just the same.
 *
 * @param {Uint8Array} signature - The 64-byte `r ‖ s` signature, low-S.
 *
 * @returns {Buffer} The 64-byte `r ‖ (n - s)` signature.
 */
function withHighS(signature: Uint8Array): Buffer {
  const s = BigInt(`0x${Buffer.from(signature.subarray(32)).toString('hex')}`);
  return Buffer.concat([
    signature.subarray(0, 32),
    Buffer.from((SECP256K1_N - s).toString(16).padStart(64, '0'), 'hex'),
  ]);
}

/**
 * A 65-byte uncompressed point that is not on secp256k1, as a card answers for a key on another curve (an SSH key on
 * P-256, say).
 *
 * @returns {Buffer} `04`, then 64 random bytes.
 */
function foreignPoint(): Buffer {
  return Buffer.concat([hexBytes('04'), fakeBytes(64)]);
}

/**
 * Answers a PSO:CDS or INTERNAL AUTHENTICATE like the card would: once `beforeSign` settles (the touch), a signature
 * over the digest.
 *
 * @param {Buffer} apdu - The command APDU, holding the 32-byte digest.
 * @param {Buffer} signingKey - The private key the card signs with.
 * @param {FakeCardOptions} options - `beforeSign`, waited for before signing, and `highS`, for the high-S form.
 *
 * @returns {Promise<Buffer>} The 64-byte compact signature, then status 9000.
 */
async function signReply(apdu: Buffer, signingKey: Buffer, options: FakeCardOptions): Promise<Buffer> {
  const digest = Buffer.from(apdu.subarray(5, 5 + 32));
  await options.beforeSign?.();
  const signature = secp256k1.sign(digest, signingKey, { prehash: false });
  return Buffer.concat([options.highS === true ? withHighS(signature) : Buffer.from(signature), hexBytes('90 00')]);
}

/**
 * The READ PUBLIC KEY answer of one slot: the 7F49 template, or 6A88 for an empty slot.
 *
 * @param {Buffer} publicKey - The slot's 65-byte uncompressed public key.
 * @param {boolean | undefined} isEmpty - Whether the slot is empty.
 *
 * @returns {Buffer} The response, status word included.
 */
function publicKeyReply(publicKey: Buffer, isEmpty: boolean | undefined): Buffer {
  return isEmpty === true
    ? hexBytes('6A 88')
    : Buffer.concat([hexBytes('7F 49 43 86 41'), publicKey, hexBytes('90 00')]);
}

/**
 * The answers of a fake card that do not depend on the command data (READ PUBLIC KEY is keyed with its CRT).
 *
 * @param {FakeCardOptions} options - Card settings.
 * @param {{ serial: string; kdfDo: Buffer; publicKey: Buffer; authPrivateKey: Buffer }} card - The card's serial,
 * KDF-DO, the signature slot's public key and the authentication slot's private key.
 *
 * @returns {Map<string, Buffer>} Responses keyed by CLA INS P1 P2 (and the CRT for READ PUBLIC KEY), upper-case hex.
 */
function fixedResponses(
  options: FakeCardOptions,
  card: { serial: string; kdfDo: Buffer; publicKey: Buffer; authPrivateKey: Buffer },
): Map<string, Buffer> {
  const { serial, kdfDo, publicKey, authPrivateKey } = card;
  const authPublicKey = Buffer.from(secp256k1.getPublicKey(authPrivateKey, false));
  const pwStatus =
    options.pwStatus ?? `00 7F 7F 7F 03 00 ${(options.adminPinTries ?? 3).toString(16).padStart(2, '0')}`;
  return new Map<string, Buffer>([
    ['00A40400', hexBytes('90 00')],
    ['00478100B600', publicKeyReply(options.foreignKey === true ? foreignPoint() : publicKey, options.emptySlot)],
    [
      '00478100A400',
      publicKeyReply(options.foreignAuthKey === true ? foreignPoint() : authPublicKey, options.emptyAuthSlot),
    ],
    ['00CA004F', hexBytes(`D2 76 00 01 24 01 03 04 00 06 ${serial} 00 00 90 00`)],
    ['00F10000', hexBytes(`${options.firmware ?? '05 07 02'} 90 00`)],
    ['00CA006E', Buffer.concat([applicationRelatedData(fakeFingerprints(options)), hexBytes('90 00')])],
    ['00CA00D6', hexBytes(`${options.uif ?? '02 20'} 90 00`)],
    ['00CA00D8', hexBytes(`${options.authUif ?? '02 20'} 90 00`)],
    ['00CA00C4', hexBytes(`${pwStatus} 90 00`)],
    ['00CA00F9', Buffer.concat([kdfDo, hexBytes('90 00')])],
    ['00200081', hexBytes(options.verifyResponse ?? '90 00')],
    ['00200082', hexBytes(options.verifyResponse ?? '90 00')],
  ]);
}

/**
 * Makes the card refuse the VERIFY it is about to answer, as a real YubiKey refuses a wrong PIN: 6982, one user PIN
 * try spent. The first `acceptedPins` succeed, then `wrongPins` are refused, then VERIFY succeeds again.
 *
 * @param {Map<string, Buffer>} responses - The card's fixed answers; its VERIFY answers and PW status are updated.
 * @param {number} verifies - How many VERIFYs the card received, this one included.
 * @param {PinScript} script - Which to refuse; without `wrongPins` the answers stay as they are.
 */
function scriptVerify(responses: Map<string, Buffer>, verifies: number, script: PinScript): void {
  const { acceptedPins = 0, wrongPins } = script;
  if (wrongPins === undefined) {
    return;
  }
  const isWrong = verifies > acceptedPins && verifies <= acceptedPins + wrongPins;
  const reply = isWrong ? FAKE_CARD_RESPONSE.SECURITY_NOT_SATISFIED : FAKE_CARD_RESPONSE.OK;
  responses.set('00200081', reply).set('00200082', reply);
  const pwStatus = responses.get('00CA00C4');
  if (isWrong && pwStatus !== undefined) {
    const triesLeft = pwStatus.readUInt8(PW_STATUS_LAYOUT.PW1_RETRIES_INDEX);
    pwStatus.writeUInt8(Math.max(triesLeft - 1, 0), PW_STATUS_LAYOUT.PW1_RETRIES_INDEX);
  }
}

/**
 * Answers GET DATA or PUT DATA of private-use DO 0103 like the card: refused until VERIFY PW1 mode 82 succeeded.
 *
 * @param {Buffer} apdu - The command APDU.
 * @param {string} header - Its header, upper-case hex.
 * @param {FakeCardMemory} memory - The data object and whether the PIN unlocked it; PUT DATA replaces the object.
 *
 * @returns {Buffer} The data object and `9000`, `9000` after a write, or `6982` while locked.
 */
function configKeyReply(apdu: Buffer, header: string, memory: FakeCardMemory): Buffer {
  if (!memory.isOtherUnlocked) {
    return FAKE_CARD_RESPONSE.SECURITY_NOT_SATISFIED;
  }
  if (header === '00CA0103') {
    return Buffer.concat([memory.configKeyDo, hexBytes('90 00')]);
  }
  memory.configKeyDo = Buffer.from(apdu.subarray(5, 5 + (apdu[4] ?? 0)));
  return hexBytes('90 00');
}

/**
 * Records a VERIFY and unlocks its PIN mode when the script accepts it.
 *
 * @param {Buffer} apdu - The command APDU.
 * @param {string} header - Its header: mode 81 or 82.
 * @param {FakeCardMemory} memory - What the card remembers.
 * @param {{ responses: Map<string, Buffer>; pins: PinScript }} script - The scripted responses, and which VERIFYs to
 * refuse.
 */
function recordVerify(
  apdu: Buffer,
  header: string,
  memory: FakeCardMemory,
  { responses, pins }: { responses: Map<string, Buffer>; pins: PinScript },
): void {
  memory.verifiedPins.push(Buffer.from(apdu.subarray(5, 5 + (apdu[4] ?? 0))));
  scriptVerify(responses, memory.verifiedPins.length, pins);
  const isAccepted = responses.get(header)?.toString('hex') === '9000';
  memory.isSignatureUnlocked ||= header === '00200081' && isAccepted;
  memory.isOtherUnlocked ||= header === '00200082' && isAccepted;
}

/**
 * Whether the PIN allows a signature now. One with the signature key uses the PIN up.
 *
 * @param {string} header - The header of the signing command.
 * @param {FakeCardMemory} memory - What the card remembers.
 *
 * @returns {boolean} `false` when the card must refuse.
 */
function canSignNow(header: string, memory: FakeCardMemory): boolean {
  if (header === '00880000') {
    return memory.isOtherUnlocked;
  }
  const isUnlocked = memory.isSignatureUnlocked;
  memory.isSignatureUnlocked = false;
  return isUnlocked;
}

/**
 * Answers a command that does not sign: the PIN check, the configuration key's DO, or a scripted response.
 *
 * @param {Buffer} apdu - The command APDU.
 * @param {string} header - Its header, upper-case hex.
 * @param {FakeCardMemory} memory - What the card remembers; a VERIFY is recorded there.
 * @param {{ responses: Map<string, Buffer>; pins: PinScript }} script - The scripted responses, and which VERIFYs to
 * refuse.
 *
 * @returns {Promise<Buffer>} The response, or a rejection naming a header the card has no answer for.
 */
function dataReply(
  apdu: Buffer,
  header: string,
  memory: FakeCardMemory,
  script: { responses: Map<string, Buffer>; pins: PinScript },
): Promise<Buffer> {
  if (header === '00CA0103' || header === '00DA0103') {
    return Promise.resolve(configKeyReply(apdu, header, memory));
  }
  if (header === '00200081' || header === '00200082') {
    recordVerify(apdu, header, memory, script);
  }
  // READ PUBLIC KEY names its slot in the data (CRT B6 00 or A4 00), so the key includes it.
  const key = header === '00478100' ? `${header}${apdu.subarray(5, 7).toString('hex').toUpperCase()}` : header;
  const response = script.responses.get(key);
  return response === undefined ? Promise.reject(new Error(`unexpected ${header}`)) : Promise.resolve(response);
}

/**
 * Builds a fake YubiKey OpenPGP card that signs with a deterministic key.
 *
 * @param {FakeCardOptions} [options] - Card settings; defaults are a random key, serial and signature fingerprint,
 * firmware 5.7.2, touch fixed, PIN valid once, the KDF on, a key in the signature slot that also signs, and a random
 * key in the authentication slot (touch fixed) that answers INTERNAL AUTHENTICATE.
 *
 * @returns {FakeCard} The card's transmit function, what it recorded, its signer address and serial.
 */
export function fakeCard(options: FakeCardOptions = {}): FakeCard {
  const privateKey = options.privateKey ?? fakeBytes(32);
  const serial = options.serial ?? fakeSerial();
  const publicKey = Buffer.from(secp256k1.getPublicKey(privateKey, false));
  const authPrivateKey = options.authPrivateKey ?? fakeScalar();
  const kdfDo = options.kdfDo ?? createKdfDo(fakeBytes).encoded;
  const memory: FakeCardMemory = {
    headers: [],
    verifiedPins: [],
    configKeyDo: Buffer.from(options.configKeyDo ?? Buffer.alloc(0)),
    isSignatureUnlocked: false,
    isOtherUnlocked: false,
  };
  const signingKeys = new Map([
    ['002A9E9A', options.signingKey ?? privateKey],
    ['00880000', options.authSigningKey ?? authPrivateKey],
  ]);
  const responses = fixedResponses(options, { serial, kdfDo, publicKey, authPrivateKey });
  /**
   * Answers one APDU like the card would, recording its header (and the PIN verifier for VERIFY).
   *
   * @param {Buffer} apdu - The command APDU.
   *
   * @returns {Promise<Buffer>} The scripted response, or a signature over the digest for PSO:CDS and INTERNAL
   * AUTHENTICATE, which are refused with 6982 until their PIN mode is verified.
   */
  const transmit: Transmit = (apdu: Buffer): Promise<Buffer> => {
    const header = apdu.subarray(0, 4).toString('hex').toUpperCase();
    memory.headers.push(header);
    const signingKey = signingKeys.get(header);
    if (signingKey === undefined) {
      return dataReply(apdu, header, memory, { responses, pins: options });
    }
    return canSignNow(header, memory)
      ? signReply(apdu, signingKey, options)
      : Promise.resolve(FAKE_CARD_RESPONSE.SECURITY_NOT_SATISFIED);
  };
  return {
    transmit,
    headers: memory.headers,
    verifiedPins: memory.verifiedPins,
    address: publicKeyToAddress(`0x${publicKey.toString('hex')}`),
    bitcoinPublicKey: Buffer.from(secp256k1.getPublicKey(authPrivateKey, true)),
    serial,
    kdf: parseKdfDo(kdfDo),
    configKeyDo: (): Buffer => Buffer.from(memory.configKeyDo),
    reset: (): void => {
      memory.isSignatureUnlocked = false;
      memory.isOtherUnlocked = false;
    },
  };
}
