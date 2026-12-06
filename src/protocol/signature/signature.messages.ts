import { localize } from '#src/shared/i18n/localize.ts';
import { SCALAR_BYTES } from '#src/protocol/signature/signature.constants.ts';

/** The English text of the signature helpers: the reference every other locale follows. */
const EN = {
  /** A hash that is not 32 bytes of hex. */
  hashFormat: `must be a 0x-prefixed ${SCALAR_BYTES}-byte hex string`,
  /** A signature with a scalar out of range. */
  scalarRange: 'r and s must be in [1, n-1]',
  /** A raw signature of the wrong length; the length follows. */
  signatureLength: (length: number): string => `Unexpected signature length ${length}`,
  /** A signature that recovers to another address. */
  wrongSigner: 'Signature does not recover to the YubiKey address',
};

/** The text of the signature helpers, in the locale of the environment. */
export const SIGNATURE_MESSAGES: typeof EN = localize<typeof EN>({ en: EN });
