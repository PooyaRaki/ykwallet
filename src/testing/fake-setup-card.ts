import { hexBytes } from '#src/testing/hex-bytes.ts';
import { parseKdfDo } from '#src/core/openpgp/card-data.ts';
import { readTlvSequence } from '#src/core/apdu/ber-tlv.ts';
import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import { derivePinVerifier } from '#src/core/openpgp/kdf.ts';
import { SETUP_COMMANDS } from '#src/core/apdu/apdu.constants.ts';
import { pwStatusOf } from '#src/testing/fake-setup-card-status.ts';
import { assertAllowedApdu } from '#src/core/apdu/apdu-allowlist.ts';
import { TOUCH_FIXED_UIF } from '#src/modules/setup/setup.constants.ts';
import { fakeBytes, fakeNewPin, fakeSerial } from '#src/testing/faker.ts';
import { applicationRelatedData } from '#src/testing/application-related-data.ts';
import { terminate, answerTerminated } from '#src/testing/fake-setup-card-reset.ts';
import { FAKE_PIN_TRIES, FAKE_CARD_RESPONSE } from '#src/testing/testing.constants.ts';
import { importKey, generateKey, isAuthenticationCrt } from '#src/testing/fake-setup-card-keys.ts';
import { KDF_TAG, DEFAULT_ADMIN_PIN, FINGERPRINT_LENGTH } from '#src/core/openpgp/openpgp.constants.ts';
import type {
  FakeSetupCard,
  FakeSetupCardModel,
  FakeSetupCardState,
  FakeSetupCardOptions,
} from '#src/testing/testing.types.ts';

const {
  OK,
  NOT_FOUND,
  PIN_BLOCKED,
  MEMORY_FAILURE,
  SECURITY_NOT_SATISFIED,
  CONDITIONS_NOT_SATISFIED,
}: typeof FAKE_CARD_RESPONSE = FAKE_CARD_RESPONSE;

/**
 * Reads the initial PIN hashes (tags 87 and 88) out of a KDF-DO.
 *
 * @param {Buffer} kdfDo - The KDF-DO value as written with PUT DATA F9.
 *
 * @returns {{ user: Buffer; admin: Buffer }} The user and admin PIN verifiers the card accepts afterwards.
 * @throws {Error} If the KDF-DO lacks one of the hashes.
 */
function initialHashes(kdfDo: Buffer): { user: Buffer; admin: Buffer } {
  const elements = readTlvSequence(kdfDo);
  const user = elements.find((element) => element.tag === KDF_TAG.PW1_INITIAL_HASH)?.value;
  const admin = elements.find((element) => element.tag === KDF_TAG.PW3_INITIAL_HASH)?.value;
  if (user === undefined || admin === undefined) {
    throw new Error('KDF-DO without initial PIN hashes');
  }
  return { user: Buffer.from(user), admin: Buffer.from(admin) };
}

/**
 * Gives the admin PIN the card starts with: the `adminPin` option, else the factory PIN under a given KDF-DO (its
 * initial hash is of that PIN), else a random one.
 *
 * @param {FakeSetupCardOptions} options - The card settings.
 *
 * @returns {Buffer} A new buffer with the PIN.
 */
function startingAdminPin(options: FakeSetupCardOptions): Buffer {
  if (options.adminPin !== undefined) {
    return Buffer.from(options.adminPin);
  }
  return Buffer.from(options.kdfDo === undefined ? fakeNewPin('admin') : DEFAULT_ADMIN_PIN);
}

/**
 * Gives the fingerprint a card starts with when the test does not choose one.
 *
 * @param {Buffer | undefined} publicKey - The key in the signature slot, or `undefined` for an empty slot.
 *
 * @returns {Buffer} All zero for an empty slot, else a random fingerprint.
 */
function startingFingerprint(publicKey: Buffer | undefined): Buffer {
  return publicKey === undefined ? Buffer.alloc(FINGERPRINT_LENGTH) : fakeBytes(FINGERPRINT_LENGTH);
}

/**
 * Gives the PIN verifiers the card starts with. Without a KDF they are the PINs themselves (the user PIN random).
 * Under a KDF-DO they are its initial hashes, except that a chosen `adminPin` replaces the admin one with its hash.
 *
 * @param {FakeSetupCardOptions} options - The card settings.
 * @param {Buffer} adminPin - The admin PIN the card starts with.
 *
 * @returns {{ user: Buffer; admin: Buffer }} The user and admin PIN verifiers the card accepts.
 */
function startingVerifiers(options: FakeSetupCardOptions, adminPin: Buffer): { user: Buffer; admin: Buffer } {
  if (options.kdfDo === undefined) {
    return { user: Buffer.from(fakeNewPin('user')), admin: Buffer.from(adminPin) };
  }
  const hashes = initialHashes(options.kdfDo);
  if (options.adminPin === undefined) {
    return hashes;
  }
  return { user: hashes.user, admin: derivePinVerifier(adminPin, parseKdfDo(options.kdfDo), 'admin') };
}

/**
 * Builds the starting state of the fake card.
 *
 * @param {FakeSetupCardOptions} options - The card settings.
 * @param {Buffer} adminPin - The admin PIN the card starts with.
 *
 * @returns {FakeSetupCardState} A fresh state.
 */
function initialState(options: FakeSetupCardOptions, adminPin: Buffer): FakeSetupCardState {
  const hashes = startingVerifiers(options, adminPin);
  return {
    adminVerifier: hashes.admin,
    userVerifier: hashes.user,
    adminPinTries: options.adminPinTries ?? FAKE_PIN_TRIES,
    userPinTries: options.userPinTries ?? FAKE_PIN_TRIES,
    terminated: false,
    adminVerified: false,
    kdfDo: options.kdfDo ?? hexBytes('81 01 00'),
    attributes: undefined,
    publicKey: options.publicKey,
    fingerprint: options.fingerprint ?? startingFingerprint(options.publicKey),
    generationTime: undefined,
    uif: options.uif ?? hexBytes('00 20'),
    authUif: options.authUif ?? hexBytes('00 20'),
    authAttributes: undefined,
    authPublicKey: options.authPublicKey,
    authFingerprint: startingFingerprint(options.authPublicKey),
    authGenerationTime: undefined,
    pinValidity: options.pinOnce === true ? 0x00 : 0x01,
    resettingCode: options.resettingCode,
  };
}

/**
 * Answers VERIFY PW3, counting a wrong PIN against the tries. Like a real YubiKey, it answers a wrong PIN with 6982.
 *
 * @param {FakeSetupCardState} state - The card state; updated in place.
 * @param {Buffer} verifier - The command data.
 *
 * @returns {Buffer} The response.
 */
function verify(state: FakeSetupCardState, verifier: Buffer): Buffer {
  if (state.adminPinTries === 0) {
    return PIN_BLOCKED;
  }
  if (!verifier.equals(state.adminVerifier)) {
    state.adminPinTries -= 1;
    state.adminVerified = false;
    return SECURITY_NOT_SATISFIED;
  }
  state.adminPinTries = FAKE_PIN_TRIES;
  state.adminVerified = true;
  return OK;
}

/**
 * Answers VERIFY PW1, counting a wrong PIN against the user PIN tries, with the same 6982 as {@link verify}.
 *
 * @param {FakeSetupCardState} state - The card state; updated in place.
 * @param {Buffer} verifier - The command data.
 *
 * @returns {Buffer} The response.
 */
function verifyUser(state: FakeSetupCardState, verifier: Buffer): Buffer {
  if (state.userPinTries === 0) {
    return PIN_BLOCKED;
  }
  if (!verifier.equals(state.userVerifier)) {
    state.userPinTries -= 1;
    return SECURITY_NOT_SATISFIED;
  }
  state.userPinTries = FAKE_PIN_TRIES;
  return OK;
}

/**
 * Answers CHANGE REFERENCE DATA for PW3 (`old ‖ new`).
 *
 * @param {FakeSetupCardState} state - The card state; updated in place.
 * @param {Buffer} data - The command data.
 *
 * @returns {Buffer} The response.
 */
function changeAdminPin(state: FakeSetupCardState, data: Buffer): Buffer {
  const old = data.subarray(0, state.adminVerifier.length);
  const response = verify(state, old);
  if (response === OK) {
    state.adminVerifier = Buffer.from(data.subarray(old.length));
    state.adminVerified = false;
  }
  return response;
}

/**
 * Applies the KDF-DO write: both PINs become the factory PINs hashed with the new KDF, a Resetting Code is dropped, and
 * PW3 must be verified again.
 *
 * @param {FakeSetupCardState} state - The card state; updated in place.
 * @param {Buffer} data - The new KDF-DO.
 */
function writeKdf(state: FakeSetupCardState, data: Buffer): void {
  const hashes = initialHashes(data);
  state.kdfDo = data;
  state.userVerifier = hashes.user;
  state.adminVerifier = hashes.admin;
  state.resettingCode = undefined;
  state.adminVerified = false;
}

/**
 * Lists the writes the fake models that need PW3 verified, each applying its data to the card's state.
 *
 * @param {FakeSetupCardState} state - The card's state; a write updates it in place.
 * @param {Buffer} data - A copy of the command data.
 *
 * @returns {Record<string, () => void>} The writes, keyed by CLA INS P1 P2 as upper-case hex.
 */
function adminWrites(state: FakeSetupCardState, data: Buffer): Record<string, () => void> {
  return {
    '00DA00C1': (): void => {
      state.attributes = data;
    },
    '00DA00C4': (): void => {
      state.pinValidity = data.at(0) ?? 0x01;
    },
    '00DA00C7': (): void => {
      state.fingerprint = data;
    },
    '00DA00CE': (): void => {
      state.generationTime = data;
    },
    '00DA00D6': (): void => {
      state.uif = data;
    },
    '00DA00C3': (): void => {
      state.authAttributes = data;
    },
    '00DA00C9': (): void => {
      state.authFingerprint = data;
    },
    '00DA00D0': (): void => {
      state.authGenerationTime = data;
    },
    '00DA00D8': (): void => {
      state.authUif = data;
    },
    '00DA00D3': (): void => {
      state.resettingCode = data;
    },
    '00DA00F9': (): void => writeKdf(state, data),
    '002C0281': (): void => {
      state.userVerifier = data;
      state.userPinTries = FAKE_PIN_TRIES;
    },
  };
}

/**
 * Tells whether a command writes a touch policy that is `fixed`, which a real card refuses until the key is replaced.
 *
 * @param {FakeSetupCardState} state - The card's state.
 * @param {string} header - CLA INS P1 P2 as upper-case hex.
 *
 * @returns {boolean} `true` for a write the card must refuse.
 */
function isFixedTouchWrite(state: FakeSetupCardState, header: string): boolean {
  const written: Record<string, Buffer> = { '00DA00D6': state.uif, '00DA00D8': state.authUif };
  return written[header]?.equals(TOUCH_FIXED_UIF) === true;
}

/**
 * Applies a command that needs PW3 verified first.
 *
 * @param {FakeSetupCardModel} card - The card; its state is updated in place.
 * @param {string} header - CLA INS P1 P2 as upper-case hex.
 * @param {Buffer} data - A copy of the command data.
 *
 * @returns {Buffer | undefined} The response, or `undefined` for a command the fake does not model.
 */
function adminWrite(card: FakeSetupCardModel, header: string, data: Buffer): Buffer | undefined {
  if (header === '00DB3FFF') {
    return importKey(card.state, data);
  }
  if (header === '00478000') {
    return generateKey(card.state, data);
  }
  if (header === card.options.ignoreWrite) {
    return OK;
  }
  const write = adminWrites(card.state, data)[header];
  write?.();
  return write === undefined ? undefined : OK;
}

/**
 * Answers a command that needs PW3 verified: refused until it is, and refused as unexpected when not modelled.
 *
 * @param {FakeSetupCardModel} card - The card; its state is updated in place.
 * @param {string} header - CLA INS P1 P2 as upper-case hex.
 * @param {Buffer} data - A copy of the command data.
 *
 * @returns {Buffer} The response, status word included.
 * @throws {Error} For a command the fake does not model.
 */
function answerAdminWrite(card: FakeSetupCardModel, header: string, data: Buffer): Buffer {
  if (!card.state.adminVerified) {
    return SECURITY_NOT_SATISFIED;
  }
  if (isFixedTouchWrite(card.state, header)) {
    return CONDITIONS_NOT_SATISFIED;
  }
  const response = adminWrite(card, header, data);
  if (response === undefined) {
    throw new Error(`unexpected ${header}`);
  }
  return response;
}

/**
 * Lists the commands the fake answers without PW3, each reading (or for VERIFY, CHANGE and TERMINATE, updating) the
 * card's state.
 *
 * @param {FakeSetupCardModel} card - The card; a command may update its state in place.
 * @param {Buffer} data - A copy of the command data.
 *
 * @returns {Record<string, () => Buffer>} The answers, keyed by CLA INS P1 P2 as upper-case hex.
 */
function cardReads(card: FakeSetupCardModel, data: Buffer): Record<string, () => Buffer> {
  const { options, state } = card;
  const publicKey = state.publicKey === undefined ? undefined : (options.readBackPublicKey ?? state.publicKey);
  const authPublicKey =
    state.authPublicKey === undefined ? undefined : (options.readBackAuthPublicKey ?? state.authPublicKey);
  const readKey = isAuthenticationCrt(data) ? authPublicKey : publicKey;
  return {
    '00A40400': () => OK,
    '00CA004F': () => hexBytes(`D2 76 00 01 24 01 03 04 00 06 ${card.serial} 00 00 90 00`),
    '00F10000': () => hexBytes(`${options.firmware ?? '05 07 02'} 90 00`),
    '00CA00D6': () => Buffer.concat([state.uif, OK]),
    '00CA00D8': () => Buffer.concat([state.authUif, OK]),
    '00CA00C4': () => Buffer.concat([pwStatusOf(state), OK]),
    '00CA00F9': () => Buffer.concat([state.kdfDo, OK]),
    '00CA006E': () =>
      Buffer.concat([
        applicationRelatedData(Buffer.concat([state.fingerprint, card.decryptionFingerprint, state.authFingerprint])),
        OK,
      ]),
    '00478100': () => (readKey === undefined ? NOT_FOUND : Buffer.concat([hexBytes('7F 49 43 86 41'), readKey, OK])),
    '00200083': () => verify(state, data),
    '00240083': () => changeAdminPin(state, data),
    '00200081': () => verifyUser(state, data),
    '00E60000': () => terminate(state),
    '00440000': () => CONDITIONS_NOT_SATISFIED,
  };
}

/**
 * Answers one allowed APDU from the card's state.
 *
 * @param {FakeSetupCardModel} card - The card; its state is updated in place.
 * @param {string} header - CLA INS P1 P2 as upper-case hex.
 * @param {Buffer} data - A copy of the command data.
 *
 * @returns {Buffer} The response, status word included.
 * @throws {Error} For a command the fake does not model.
 */
function answer(card: FakeSetupCardModel, header: string, data: Buffer): Buffer {
  if (card.state.terminated) {
    return answerTerminated(card.state, header);
  }
  const read = cardReads(card, data)[header];
  return read === undefined ? answerAdminWrite(card, header, data) : read();
}

/**
 * Copies the data of a short command APDU.
 *
 * @param {Buffer} apdu - The command APDU.
 *
 * @returns {Buffer} A copy of its data; empty when it has none.
 */
function commandData(apdu: Buffer): Buffer {
  return apdu.length > 5 ? Buffer.from(apdu.subarray(5, 5 + (apdu[4] ?? 0))) : Buffer.alloc(0);
}

/**
 * Builds a stateful fake OpenPGP card for setup: it answers the read commands from its state, checks PW3, applies the
 * setup writes, and refuses every APDU that is not on the setup allowlist. Writing the KDF-DO resets both PINs to the
 * factory PINs under the new KDF and drops the PW3 verification (the `'default'` behaviour).
 *
 * @param {FakeSetupCardOptions} [options] - Card settings; by default KDF off, an empty slot, touch off, a random
 * admin PIN with 3 tries.
 *
 * @returns {FakeSetupCard} The card's transmit function, the headers it received, its starting admin PIN, its state and
 * its serial.
 */
export function fakeSetupCard(options: FakeSetupCardOptions = {}): FakeSetupCard {
  const adminPin = startingAdminPin(options);
  const card: FakeSetupCardModel = {
    options,
    state: initialState(options, adminPin),
    serial: fakeSerial(),
    decryptionFingerprint: fakeBytes(FINGERPRINT_LENGTH),
  };
  const headers: string[] = [];
  let failuresLeft = options.failTimes ?? Number.POSITIVE_INFINITY;
  let passesLeft = options.failAfter ?? 0;

  /**
   * Checks the APDU against the setup allowlist, records its header and answers it (or fails it on purpose).
   *
   * @param {Buffer} apdu - The command APDU.
   *
   * @returns {Promise<Buffer>} The response, or a rejection for an APDU off the allowlist.
   */
  const transmit: Transmit = (apdu: Buffer): Promise<Buffer> => {
    try {
      assertAllowedApdu(apdu, SETUP_COMMANDS);
      const header = apdu.subarray(0, 4).toString('hex').toUpperCase();
      headers.push(header);
      if (header === options.failOn && passesLeft > 0) {
        passesLeft -= 1;
      } else if (header === options.failOn && failuresLeft > 0) {
        failuresLeft -= 1;
        return Promise.resolve(MEMORY_FAILURE);
      }
      return Promise.resolve(answer(card, header, commandData(apdu)));
    } catch (error) {
      return Promise.reject(error);
    }
  };

  return { transmit, headers, adminPin, state: card.state, serial: card.serial };
}
