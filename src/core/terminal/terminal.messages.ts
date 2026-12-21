import { DE } from '#src/core/terminal/locales/de.ts';
import { EN } from '#src/core/terminal/locales/en.ts';
import { localize } from '#src/shared/i18n/localize.ts';
import type { Messages } from '#src/core/terminal/locales/messages.types.ts';

/** The text of the terminal layer, in the locale of the environment. */
export const TERMINAL_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
