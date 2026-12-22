import { DE } from '#src/core/openpgp/locales/de.ts';
import { EN } from '#src/core/openpgp/locales/en.ts';
import { ES } from '#src/core/openpgp/locales/es.ts';
import { FR } from '#src/core/openpgp/locales/fr.ts';
import { localize } from '#src/shared/i18n/localize.ts';

/** The text of the OpenPGP card commands, in the locale of the environment. */
export const OPENPGP_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
