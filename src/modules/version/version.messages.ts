import { DE } from '#src/modules/version/locales/de.ts';
import { EN } from '#src/modules/version/locales/en.ts';
import { localize } from '#src/shared/i18n/localize.ts';
import type { Messages } from '#src/modules/version/locales/messages.types.ts';

/** The text of `ykwallet --version`, in the locale of the environment. */
export const VERSION_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
