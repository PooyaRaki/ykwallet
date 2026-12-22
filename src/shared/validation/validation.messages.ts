import { localize } from '#src/shared/i18n/localize.ts';
import { DE } from '#src/shared/validation/locales/de.ts';
import { EN } from '#src/shared/validation/locales/en.ts';
import { ES } from '#src/shared/validation/locales/es.ts';
import { FR } from '#src/shared/validation/locales/fr.ts';

/** The text of the validation helpers, in the locale of the environment. */
export const VALIDATION_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
