import { DE } from '#src/modules/address/locales/de.ts';
import { EN } from '#src/modules/address/locales/en.ts';
import { ES } from '#src/modules/address/locales/es.ts';
import { FR } from '#src/modules/address/locales/fr.ts';
import { localize } from '#src/shared/i18n/localize.ts';

/** The text of `ykwallet address`, in the locale of the environment. */
export const ADDRESS_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
