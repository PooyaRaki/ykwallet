import { DE } from '#src/modules/btc/tx/locales/de.ts';
import { EN } from '#src/modules/btc/tx/locales/en.ts';
import { localize } from '#src/shared/i18n/localize.ts';
import type { Messages } from '#src/modules/btc/tx/locales/messages.types.ts';

/** The text of Bitcoin transactions, in the locale of the environment. */
export const BTC_TX_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
