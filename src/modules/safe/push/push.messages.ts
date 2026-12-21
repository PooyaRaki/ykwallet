import { localize } from '#src/shared/i18n/localize.ts';
import { DE } from '#src/modules/safe/push/locales/de.ts';
import { EN } from '#src/modules/safe/push/locales/en.ts';
import { ES } from '#src/modules/safe/push/locales/es.ts';
import { FR } from '#src/modules/safe/push/locales/fr.ts';

/** The text of `ykwallet safe push`, in the locale of the environment. */
export const PUSH_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
