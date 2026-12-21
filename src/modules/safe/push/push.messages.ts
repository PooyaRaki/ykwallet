import { localize } from '#src/shared/i18n/localize.ts';
import { DE } from '#src/modules/safe/push/locales/de.ts';
import { EN } from '#src/modules/safe/push/locales/en.ts';
import type { Messages } from '#src/modules/safe/push/locales/messages.types.ts';

/** The text of `ykwallet safe push`, in the locale of the environment. */
export const PUSH_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
