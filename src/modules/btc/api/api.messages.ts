import { DE } from '#src/modules/btc/api/locales/de.ts';
import { EN } from '#src/modules/btc/api/locales/en.ts';
import { localize } from '#src/shared/i18n/localize.ts';
import type { Messages } from '#src/modules/btc/api/locales/messages.types.ts';

/** The text of the Esplora server, in the locale of the environment. */
export const BTC_API_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
