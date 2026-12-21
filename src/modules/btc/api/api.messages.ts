import { DE } from '#src/modules/btc/api/locales/de.ts';
import { EN } from '#src/modules/btc/api/locales/en.ts';
import { ES } from '#src/modules/btc/api/locales/es.ts';
import { FR } from '#src/modules/btc/api/locales/fr.ts';
import { localize } from '#src/shared/i18n/localize.ts';

/** The text of the Esplora server, in the locale of the environment. */
export const BTC_API_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
