import { DE } from '#src/modules/address/locales/de.ts';
import { EN } from '#src/modules/address/locales/en.ts';
import { localize } from '#src/shared/i18n/localize.ts';
import type { Messages } from '#src/modules/address/locales/messages.types.ts';

/** The text of `ykwallet address`, in the locale of the environment. */
export const ADDRESS_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
