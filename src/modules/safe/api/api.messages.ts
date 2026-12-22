import { localize } from '#src/shared/i18n/localize.ts';
import { DE } from '#src/modules/safe/api/locales/de.ts';
import { EN } from '#src/modules/safe/api/locales/en.ts';
import { ES } from '#src/modules/safe/api/locales/es.ts';
import { FR } from '#src/modules/safe/api/locales/fr.ts';

/** The text of the Safe services, in the locale of the environment. */
export const SAFE_API_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
