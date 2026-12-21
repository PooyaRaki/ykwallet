import { DE } from '#src/core/config/locales/de.ts';
import { EN } from '#src/core/config/locales/en.ts';
import { localize } from '#src/shared/i18n/localize.ts';
import type { Messages } from '#src/core/config/locales/messages.types.ts';

/** The text of the configuration, in the locale of the environment. */
export const CONFIG_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
