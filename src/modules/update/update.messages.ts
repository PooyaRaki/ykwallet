import { DE } from '#src/modules/update/locales/de.ts';
import { EN } from '#src/modules/update/locales/en.ts';
import { localize } from '#src/shared/i18n/localize.ts';
import type { Messages } from '#src/modules/update/locales/messages.types.ts';

/** The text of `ykwallet update`, in the locale of the environment. */
export const UPDATE_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
