import { localize } from '#src/shared/i18n/localize.ts';
import { DE } from '#src/modules/safe/sign/safe/locales/de.ts';
import { EN } from '#src/modules/safe/sign/safe/locales/en.ts';
import { ES } from '#src/modules/safe/sign/safe/locales/es.ts';
import { FR } from '#src/modules/safe/sign/safe/locales/fr.ts';

/** The text of the Safe transaction, in the locale of the environment. */
export const SAFE_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
