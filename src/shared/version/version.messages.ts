import { DE } from '#src/shared/version/locales/de.ts';
import { EN } from '#src/shared/version/locales/en.ts';
import { ES } from '#src/shared/version/locales/es.ts';
import { FR } from '#src/shared/version/locales/fr.ts';
import { localize } from '#src/shared/i18n/localize.ts';

/** The text of the version checks, in the locale of the environment. */
export const VERSION_FORMAT_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
