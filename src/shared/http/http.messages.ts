import { DE } from '#src/shared/http/locales/de.ts';
import { EN } from '#src/shared/http/locales/en.ts';
import { ES } from '#src/shared/http/locales/es.ts';
import { FR } from '#src/shared/http/locales/fr.ts';
import { localize } from '#src/shared/i18n/localize.ts';

/** The text of HTTP requests, in the locale of the environment. */
export const HTTP_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
