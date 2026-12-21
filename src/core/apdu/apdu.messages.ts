import { DE } from '#src/core/apdu/locales/de.ts';
import { EN } from '#src/core/apdu/locales/en.ts';
import { localize } from '#src/shared/i18n/localize.ts';
import type { Messages } from '#src/core/apdu/locales/messages.types.ts';

/** The text of the APDU layer, in the locale of the environment. */
export const APDU_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
