import { localize } from '#src/shared/i18n/localize.ts';
import { DE } from '#src/modules/btc/balance/locales/de.ts';
import { EN } from '#src/modules/btc/balance/locales/en.ts';

/** The text of `ykwallet btc balance`, in the locale of the environment. */
export const BTC_BALANCE_MESSAGES = localize({ en: EN, de: DE });
