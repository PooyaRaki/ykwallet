import { DE } from '#src/modules/btc/locales/de.ts';
import { EN } from '#src/modules/btc/locales/en.ts';
import { localize } from '#src/shared/i18n/localize.ts';
import type { Messages } from '#src/modules/btc/locales/messages.types.ts';

/** The text of `ykwallet btc`, in the locale of the environment. */
export const BTC_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
