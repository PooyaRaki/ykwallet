import { localize } from '#src/shared/i18n/localize.ts';
import { DE } from '#src/modules/btc/address/locales/de.ts';
import { EN } from '#src/modules/btc/address/locales/en.ts';
import { ES } from '#src/modules/btc/address/locales/es.ts';
import { FR } from '#src/modules/btc/address/locales/fr.ts';

/** The text of `ykwallet btc address`, in the locale of the environment. */
export const BTC_ADDRESS_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
