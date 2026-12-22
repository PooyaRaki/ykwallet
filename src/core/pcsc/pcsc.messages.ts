import { DE } from '#src/core/pcsc/locales/de.ts';
import { EN } from '#src/core/pcsc/locales/en.ts';
import { ES } from '#src/core/pcsc/locales/es.ts';
import { FR } from '#src/core/pcsc/locales/fr.ts';
import { localize } from '#src/shared/i18n/localize.ts';

/** The text of the PC/SC transport, in the locale of the environment. */
export const PCSC_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
