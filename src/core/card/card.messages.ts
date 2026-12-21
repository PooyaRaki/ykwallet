import { DE } from '#src/core/card/locales/de.ts';
import { EN } from '#src/core/card/locales/en.ts';
import { localize } from '#src/shared/i18n/localize.ts';
import type { Messages } from '#src/core/card/locales/messages.types.ts';

/** The text of a YubiKey's OpenPGP card, in the locale of the environment. */
export const CARD_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
