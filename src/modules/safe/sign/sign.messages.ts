import { localize } from '#src/shared/i18n/localize.ts';
import { DE } from '#src/modules/safe/sign/locales/de.ts';
import { EN } from '#src/modules/safe/sign/locales/en.ts';
import { ES } from '#src/modules/safe/sign/locales/es.ts';
import { FR } from '#src/modules/safe/sign/locales/fr.ts';

/** The text of `ykwallet safe sign`, in the locale of the environment. */
export const SIGN_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
