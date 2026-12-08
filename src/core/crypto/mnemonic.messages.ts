import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of the mnemonic: the reference every other locale follows. */
const EN = {
  /** Message of every refused mnemonic; it never names a word. */
  invalidMnemonic: 'The mnemonic is not a valid English BIP-39 mnemonic.',
  /** Refusal for a passphrase with a byte outside printable ASCII. */
  passphraseNotAscii:
    'The passphrase must be printable ASCII (letters, digits, symbols and spaces) so every wallet derives the same key',
};

/** The text of the mnemonic, in the locale of the environment. */
export const MNEMONIC_MESSAGES: typeof EN = localize<typeof EN>({ en: EN });
