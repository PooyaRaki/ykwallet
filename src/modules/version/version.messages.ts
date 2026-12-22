import { DE } from '#src/modules/version/locales/de.ts';
import { EN } from '#src/modules/version/locales/en.ts';
import { ES } from '#src/modules/version/locales/es.ts';
import { FR } from '#src/modules/version/locales/fr.ts';
import { localize } from '#src/shared/i18n/localize.ts';

/** The text of `ykwallet --version`, in the locale of the environment. */
export const VERSION_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
