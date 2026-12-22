import { localize } from '#src/shared/i18n/localize.ts';
import { DE } from '#src/modules/completion/locales/de.ts';
import { EN } from '#src/modules/completion/locales/en.ts';
import { ES } from '#src/modules/completion/locales/es.ts';
import { FR } from '#src/modules/completion/locales/fr.ts';

/** The text of `ykwallet completion`, in the locale of the environment. */
export const COMPLETION_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
