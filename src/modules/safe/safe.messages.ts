import { DE } from '#src/modules/safe/locales/de.ts';
import { EN } from '#src/modules/safe/locales/en.ts';
import { localize } from '#src/shared/i18n/localize.ts';
import type { Messages } from '#src/modules/safe/locales/messages.types.ts';

/** The text of `ykwallet safe`, in the locale of the environment. */
export const SAFE_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
