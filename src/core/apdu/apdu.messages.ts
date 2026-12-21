import { DE } from '#src/core/apdu/locales/de.ts';
import { EN } from '#src/core/apdu/locales/en.ts';
import { ES } from '#src/core/apdu/locales/es.ts';
import { FR } from '#src/core/apdu/locales/fr.ts';
import { localize } from '#src/shared/i18n/localize.ts';

/** The text of the APDU layer, in the locale of the environment. */
export const APDU_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
