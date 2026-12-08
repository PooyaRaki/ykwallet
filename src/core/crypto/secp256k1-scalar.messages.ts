import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of the secp256k1 scalar helpers: the reference every other locale follows. */
const EN = {
  /** Shown when a BIP-32 step lands on an invalid key, which happens with a probability below 2^-127. */
  invalidDerivedKey: 'The derived key is not a valid secp256k1 key; run setup again',
};

/** The text of the secp256k1 scalar helpers, in the locale of the environment. */
export const SECP256K1_SCALAR_MESSAGES: typeof EN = localize<typeof EN>({ en: EN });
