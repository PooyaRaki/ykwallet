import { DE } from '#src/core/crypto/locales/de.ts';
import { EN } from '#src/core/crypto/locales/en.ts';
import { localize } from '#src/shared/i18n/localize.ts';
import type { Messages } from '#src/core/crypto/locales/messages.types.ts';

/** The text of the crypto helpers, in the locale of the environment. */
export const CRYPTO_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
