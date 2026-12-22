import { localize } from '#src/shared/i18n/localize.ts';
import { DE } from '#src/modules/safe/fetch/locales/de.ts';
import { EN } from '#src/modules/safe/fetch/locales/en.ts';
import { ES } from '#src/modules/safe/fetch/locales/es.ts';
import { FR } from '#src/modules/safe/fetch/locales/fr.ts';

/** The text of `ykwallet safe fetch`, in the locale of the environment. */
export const FETCH_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
