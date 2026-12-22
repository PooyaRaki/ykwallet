import { localize } from '#src/shared/i18n/localize.ts';
import { DE } from '#src/modules/safe/sign/builder/locales/de.ts';
import { EN } from '#src/modules/safe/sign/builder/locales/en.ts';
import { ES } from '#src/modules/safe/sign/builder/locales/es.ts';
import { FR } from '#src/modules/safe/sign/builder/locales/fr.ts';

/** The text of the transaction builder of `ykwallet safe sign`, in the locale of the environment. */
export const BUILDER_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
