import { DE } from '#src/modules/setup/locales/de.ts';
import { EN } from '#src/modules/setup/locales/en.ts';
import { localize } from '#src/shared/i18n/localize.ts';
import type { Messages } from '#src/modules/setup/locales/messages.types.ts';

/** The text of `ykwallet setup`, in the locale of the environment. */
export const SETUP_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
