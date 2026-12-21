import { localize } from '#src/shared/i18n/localize.ts';
import {
  OPENPGP_AID,
  PW1_MAX_LENGTH,
  PW1_MIN_LENGTH,
  PW3_MAX_LENGTH,
  PW3_MIN_LENGTH,
  FINGERPRINTS_LENGTH,
  SECP256K1_KEY_BYTES,
  MAX_KDF_ITERATION_OCTETS,
  UNCOMPRESSED_POINT_BYTES,
} from '#src/core/openpgp/openpgp.constants.ts';

/** The English text of the OpenPGP card commands: the reference every other locale follows. */
const EN = {
  /** What each command is called when the card rejects it or its input fails validation. */
  command: {
    adminPin: 'Admin PIN',
    newPin: 'New PIN',
    oldAdminPin: 'Old admin PIN',
    newAdminPin: 'New admin PIN',
    generateKey: { signature: 'Generate signature key', authentication: 'Generate authentication key' },
    importKey: { signature: 'Import signature key', authentication: 'Import authentication key' },
    internalAuthenticate: 'Sign with the authentication key',
    setUserPin: 'Set user PIN',
    changeAdminPin: 'Change admin PIN',
    selectOpenPgp: 'Select OpenPGP',
    readPublicKey: 'Read public key',
    pin: 'PIN',
    sign: 'Sign',
    wrongPin: 'Wrong PIN',
    pwStatus: 'PW status',
    digest: 'digest',
    signatureFromCard: 'signature from card',
    publicKeyFromCard: 'public key from card',
  },
  /** A PUT DATA command: what it writes, then the data object tag in hex. */
  putData: (description: string, tag: string): string => `${description} (PUT DATA ${tag})`,
  /** A KDF-DO element with a tag it should not have; the tag in hex follows. */
  kdfUnexpectedTag: (tag: string): string => `KDF-DO has unexpected tag ${tag}`,
  /** A KDF-DO element that appears twice; the tag in hex follows. */
  kdfRepeatedTag: (tag: string): string => `KDF-DO repeats tag ${tag}`,
  /** A KDF-DO naming another algorithm. */
  kdfNotIteratedSalted: 'KDF algorithm is not iterated-salted S2K',
  /** A KDF-DO the tool cannot read. */
  kdfUnsupported: 'Card uses an unsupported KDF (KDF-DO not understood)',
  /** A KDF iteration count above the limit; the count follows. */
  kdfIterationsTooLarge: (count: number): string =>
    `KDF iteration count too large (${count} > ${MAX_KDF_ITERATION_OCTETS} octets)`,
  /** Application related data without DO 73. */
  noDiscretionaryData: 'Application related data has no discretionary data objects (73)',
  /** Application related data without the fingerprints DO. */
  noFingerprints: `Application related data has no fingerprints of ${FINGERPRINTS_LENGTH} bytes or more (C5)`,
  /** A key creation time outside 32 bits. */
  invalidCreationTime: 'Creation time must be an unsigned 32-bit integer',
  /** A public key of the wrong length. */
  publicKeyLength: `Public key must be ${UNCOMPRESSED_POINT_BYTES} bytes`,
  /** A private key of the wrong length. */
  privateKeyLength: `Private key must be ${SECP256K1_KEY_BYTES} bytes`,
  /** A public key template that runs past the end of the response. */
  truncatedPublicKey: 'Truncated public key template in card response',
  /** A response without a public key. */
  noPublicKey: 'No public key in card response',
  /** A card that accepted the random PIN sent to block the user PIN. */
  randomPinAccepted: 'The card accepted a random PIN',
  /** A user PIN of the wrong length. */
  pinLength: `PIN must be ${PW1_MIN_LENGTH}–${PW1_MAX_LENGTH} bytes`,
  /** An admin PIN of the wrong length. */
  adminPinLength: `Admin PIN must be ${PW3_MIN_LENGTH}–${PW3_MAX_LENGTH} bytes`,
  /** A compressed EC point. */
  pointNotUncompressed: 'EC point must be uncompressed (start with 04)',
  /** An EC point off the curve. */
  pointNotOnCurve: 'EC point is not on secp256k1',
  /** An AID of another application. */
  aidPrefix: `must start with ${OPENPGP_AID.toString('hex').toUpperCase()}`,
  /** PW status bytes with an unknown PW1 validity. */
  pwValidity: 'first byte must be 00 or 01',
};

/** The German text of the OpenPGP card commands. */
const DE: typeof EN = {
  command: {
    adminPin: 'Admin-PIN',
    newPin: 'Neue PIN',
    oldAdminPin: 'Alte Admin-PIN',
    newAdminPin: 'Neue Admin-PIN',
    generateKey: {
      signature: 'Signaturschlüssel erzeugen',
      authentication: 'Authentifizierungsschlüssel erzeugen',
    },
    importKey: {
      signature: 'Signaturschlüssel importieren',
      authentication: 'Authentifizierungsschlüssel importieren',
    },
    internalAuthenticate: 'Mit dem Authentifizierungsschlüssel signieren',
    setUserPin: 'Benutzer-PIN setzen',
    changeAdminPin: 'Admin-PIN ändern',
    selectOpenPgp: 'OpenPGP auswählen',
    readPublicKey: 'Öffentlichen Schlüssel lesen',
    pin: 'PIN',
    sign: 'Signieren',
    wrongPin: 'Falsche PIN',
    pwStatus: 'PW-Status',
    digest: 'Digest',
    signatureFromCard: 'Signatur von der Karte',
    publicKeyFromCard: 'öffentlicher Schlüssel von der Karte',
  },
  putData: (description: string, tag: string): string => `${description} (PUT DATA ${tag})`,
  kdfUnexpectedTag: (tag: string): string => `KDF-DO enthält das unerwartete Tag ${tag}`,
  kdfRepeatedTag: (tag: string): string => `KDF-DO enthält das Tag ${tag} mehrfach`,
  kdfNotIteratedSalted: 'Der KDF-Algorithmus ist nicht Iterated-Salted-S2K',
  kdfUnsupported: 'Die Karte verwendet eine nicht unterstützte KDF (KDF-DO nicht verstanden)',
  kdfIterationsTooLarge: (count: number): string =>
    `KDF-Iterationszahl zu groß (${count} > ${MAX_KDF_ITERATION_OCTETS} Oktette)`,
  noDiscretionaryData: 'Die Application Related Data enthalten keine Discretionary Data Objects (73)',
  noFingerprints: `Die Application Related Data enthalten keine Fingerabdrücke von ${FINGERPRINTS_LENGTH} oder mehr Bytes (C5)`,
  invalidCreationTime: 'Der Erstellungszeitpunkt muss eine vorzeichenlose 32-Bit-Ganzzahl sein',
  publicKeyLength: `Der öffentliche Schlüssel muss ${UNCOMPRESSED_POINT_BYTES} Bytes lang sein`,
  privateKeyLength: `Der private Schlüssel muss ${SECP256K1_KEY_BYTES} Bytes lang sein`,
  truncatedPublicKey: 'Abgeschnittene Vorlage des öffentlichen Schlüssels in der Kartenantwort',
  noPublicKey: 'Kein öffentlicher Schlüssel in der Kartenantwort',
  randomPinAccepted: 'Die Karte hat eine zufällige PIN akzeptiert',
  pinLength: `Die PIN muss ${PW1_MIN_LENGTH}–${PW1_MAX_LENGTH} Bytes lang sein`,
  adminPinLength: `Die Admin-PIN muss ${PW3_MIN_LENGTH}–${PW3_MAX_LENGTH} Bytes lang sein`,
  pointNotUncompressed: 'Der EC-Punkt muss unkomprimiert sein (mit 04 beginnen)',
  pointNotOnCurve: 'Der EC-Punkt liegt nicht auf secp256k1',
  aidPrefix: `muss mit ${OPENPGP_AID.toString('hex').toUpperCase()} beginnen`,
  pwValidity: 'das erste Byte muss 00 oder 01 sein',
};

/** The text of the OpenPGP card commands, in the locale of the environment. */
export const OPENPGP_MESSAGES: typeof EN = localize<typeof EN>({ en: EN, de: DE });
