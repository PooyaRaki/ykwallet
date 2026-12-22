import { DE } from '#src/modules/btc/tx/locales/de.ts';
import { EN } from '#src/modules/btc/tx/locales/en.ts';
import { ES } from '#src/modules/btc/tx/locales/es.ts';
import { FR } from '#src/modules/btc/tx/locales/fr.ts';
import { localize } from '#src/shared/i18n/localize.ts';

/** The text of Bitcoin transactions, in the locale of the environment. */
export const BTC_TX_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
