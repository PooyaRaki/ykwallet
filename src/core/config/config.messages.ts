import { DE } from '#src/core/config/locales/de.ts';
import { EN } from '#src/core/config/locales/en.ts';
import { ES } from '#src/core/config/locales/es.ts';
import { FR } from '#src/core/config/locales/fr.ts';
import { localize } from '#src/shared/i18n/localize.ts';

/** The text of the configuration, in the locale of the environment. */
export const CONFIG_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
