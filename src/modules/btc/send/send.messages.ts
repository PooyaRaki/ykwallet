import { localize } from '#src/shared/i18n/localize.ts';
import { DE } from '#src/modules/btc/send/locales/de.ts';
import { EN } from '#src/modules/btc/send/locales/en.ts';
import { ES } from '#src/modules/btc/send/locales/es.ts';
import { FR } from '#src/modules/btc/send/locales/fr.ts';

/** The text of `ykwallet btc send`, in the locale of the environment. */
export const BTC_SEND_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
