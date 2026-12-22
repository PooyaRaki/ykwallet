import { DE } from '#src/modules/btc/locales/de.ts';
import { EN } from '#src/modules/btc/locales/en.ts';
import { ES } from '#src/modules/btc/locales/es.ts';
import { FR } from '#src/modules/btc/locales/fr.ts';
import { localize } from '#src/shared/i18n/localize.ts';

/** The text of `ykwallet btc`, in the locale of the environment. */
export const BTC_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
