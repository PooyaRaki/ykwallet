import { DE } from '#src/core/card/locales/de.ts';
import { EN } from '#src/core/card/locales/en.ts';
import { ES } from '#src/core/card/locales/es.ts';
import { FR } from '#src/core/card/locales/fr.ts';
import { localize } from '#src/shared/i18n/localize.ts';

/** The text of a YubiKey's OpenPGP card, in the locale of the environment. */
export const CARD_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
