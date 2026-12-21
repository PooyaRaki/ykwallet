import { localize } from '#src/shared/i18n/localize.ts';
import { DE } from '#src/modules/btc/balance/locales/de.ts';
import { EN } from '#src/modules/btc/balance/locales/en.ts';
import type { Messages } from '#src/modules/btc/balance/locales/messages.types.ts';

/** The text of `ykwallet btc balance`, in the locale of the environment. */
export const BTC_BALANCE_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
