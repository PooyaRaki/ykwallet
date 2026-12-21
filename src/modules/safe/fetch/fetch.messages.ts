import { localize } from '#src/shared/i18n/localize.ts';
import { DE } from '#src/modules/safe/fetch/locales/de.ts';
import { EN } from '#src/modules/safe/fetch/locales/en.ts';
import type { Messages } from '#src/modules/safe/fetch/locales/messages.types.ts';

/** The text of `ykwallet safe fetch`, in the locale of the environment. */
export const FETCH_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
