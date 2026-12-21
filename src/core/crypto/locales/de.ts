import { SCALAR_BYTES } from '#src/core/crypto/crypto.constants.ts';

/** The German text of the crypto helpers. */
export const DE = {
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
