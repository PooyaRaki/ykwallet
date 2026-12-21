import { localize } from '#src/shared/i18n/localize.ts';
import { DE } from '#src/modules/btc/address/locales/de.ts';
import { EN } from '#src/modules/btc/address/locales/en.ts';
import type { Messages } from '#src/modules/btc/address/locales/messages.types.ts';

/** The text of `ykwallet btc address`, in the locale of the environment. */
export const BTC_ADDRESS_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
