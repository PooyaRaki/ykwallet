import { DE } from '#src/core/npm/locales/de.ts';
import { EN } from '#src/core/npm/locales/en.ts';
import { localize } from '#src/shared/i18n/localize.ts';
import type { Messages } from '#src/core/npm/locales/messages.types.ts';

/** The text of running npm, in the locale of the environment. */
export const NPM_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
