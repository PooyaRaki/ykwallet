import { DE } from '#src/modules/mode/locales/de.ts';
import { EN } from '#src/modules/mode/locales/en.ts';
import { ES } from '#src/modules/mode/locales/es.ts';
import { FR } from '#src/modules/mode/locales/fr.ts';
import { localize } from '#src/shared/i18n/localize.ts';

/** The text of `ykwallet mode`, in the locale of the environment. */
export const MODE_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
