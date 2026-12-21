import { DE } from '#src/modules/mode/locales/de.ts';
import { EN } from '#src/modules/mode/locales/en.ts';
import { localize } from '#src/shared/i18n/localize.ts';
import type { Messages } from '#src/modules/mode/locales/messages.types.ts';

/** The text of `ykwallet mode`, in the locale of the environment. */
export const MODE_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
