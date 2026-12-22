import { DE } from '#src/core/router/locales/de.ts';
import { EN } from '#src/core/router/locales/en.ts';
import { ES } from '#src/core/router/locales/es.ts';
import { FR } from '#src/core/router/locales/fr.ts';
import { localize } from '#src/shared/i18n/localize.ts';

/** The text of the router, in the locale of the environment. */
export const ROUTER_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
