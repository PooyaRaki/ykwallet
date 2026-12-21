import { DE } from '#src/core/crypto/locales/de.ts';
import { EN } from '#src/core/crypto/locales/en.ts';
import { ES } from '#src/core/crypto/locales/es.ts';
import { FR } from '#src/core/crypto/locales/fr.ts';
import { localize } from '#src/shared/i18n/localize.ts';

/** The text of the crypto helpers, in the locale of the environment. */
export const CRYPTO_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
