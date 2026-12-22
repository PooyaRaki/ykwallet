import { DE } from '#src/modules/update/locales/de.ts';
import { EN } from '#src/modules/update/locales/en.ts';
import { ES } from '#src/modules/update/locales/es.ts';
import { FR } from '#src/modules/update/locales/fr.ts';
import { localize } from '#src/shared/i18n/localize.ts';

/** The text of `ykwallet update`, in the locale of the environment. */
export const UPDATE_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
