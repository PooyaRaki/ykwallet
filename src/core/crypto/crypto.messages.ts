import { localize } from '#src/shared/i18n/localize.ts';
import { SCALAR_BYTES } from '#src/core/crypto/crypto.constants.ts';

/** The English text of the crypto helpers: the reference every other locale follows. */
const EN = {
  /** Message of every refused mnemonic; it never names a word. */
  invalidMnemonic: 'The mnemonic is not a valid English BIP-39 mnemonic.',
  /** Refusal for a passphrase with a byte outside printable ASCII. */
  passphraseNotAscii:
    'The passphrase must be printable ASCII (letters, digits, symbols and spaces) so every wallet derives the same key',
  /** Shown when a BIP-32 step lands on an invalid key, which happens with a probability below 2^-127. */
  invalidDerivedKey: 'The derived key is not a valid secp256k1 key; run setup again',
  /** A hash that is not 32 bytes of hex. */
  hashFormat: `must be a 0x-prefixed ${SCALAR_BYTES}-byte hex string`,
  /** A signature with a scalar out of range. */
  scalarRange: 'r and s must be in [1, n-1]',
  /** A public key that is not a point of secp256k1. */
  notOnCurve: 'The public key is not a point on secp256k1',
  /** A raw signature of the wrong length; the length follows. */
  signatureLength: (length: number): string => `Unexpected signature length ${length}`,
  /** A signature that recovers to another address. */
  wrongSigner: 'Signature does not recover to the YubiKey address',
};

/** The German text of the crypto helpers. */
const DE: typeof EN = {
  invalidMnemonic: 'Die Seed-Phrase ist keine gültige englische BIP-39-Phrase.',
  passphraseNotAscii:
    'Die Passphrase muss aus druckbaren ASCII-Zeichen bestehen (Buchstaben ohne Umlaute und ß, Ziffern, Symbole und ' +
    'Leerzeichen), damit jede Wallet denselben Schlüssel ableitet',
  invalidDerivedKey: 'Der abgeleitete Schlüssel ist kein gültiger secp256k1-Schlüssel; führen Sie setup erneut aus',
  hashFormat: `muss eine Hex-Zeichenkette aus ${SCALAR_BYTES} Bytes mit dem Präfix 0x sein`,
  scalarRange: 'r und s müssen in [1, n-1] liegen',
  notOnCurve: 'Der öffentliche Schlüssel ist kein Punkt auf secp256k1',
  signatureLength: (length: number): string => `Unerwartete Signaturlänge ${length}`,
  wrongSigner: 'Die Signatur gehört nicht zur Adresse des YubiKeys',
};

/** The text of the crypto helpers, in the locale of the environment. */
export const CRYPTO_MESSAGES: typeof EN = localize<typeof EN>({ en: EN, de: DE });
