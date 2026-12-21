import { localize } from '#src/shared/i18n/localize.ts';
import { DE } from '#src/modules/btc/send/locales/de.ts';
import { EN } from '#src/modules/btc/send/locales/en.ts';
import type { Messages } from '#src/modules/btc/send/locales/messages.types.ts';

/** The text of `ykwallet btc send`, in the locale of the environment. */
export const BTC_SEND_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
