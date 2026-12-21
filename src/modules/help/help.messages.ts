import { DE } from '#src/modules/help/locales/de.ts';
import { EN } from '#src/modules/help/locales/en.ts';
import { localize } from '#src/shared/i18n/localize.ts';
import type { Messages } from '#src/modules/help/locales/messages.types.ts';

/** The text of the help, in the locale of the environment. */
export const HELP_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
