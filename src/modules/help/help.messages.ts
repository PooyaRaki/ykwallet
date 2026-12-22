import { DE } from '#src/modules/help/locales/de.ts';
import { EN } from '#src/modules/help/locales/en.ts';
import { ES } from '#src/modules/help/locales/es.ts';
import { FR } from '#src/modules/help/locales/fr.ts';
import { localize } from '#src/shared/i18n/localize.ts';

/** The text of the help, in the locale of the environment. */
export const HELP_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
