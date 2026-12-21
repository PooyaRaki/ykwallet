import { DE } from '#src/shared/http/locales/de.ts';
import { EN } from '#src/shared/http/locales/en.ts';
import { localize } from '#src/shared/i18n/localize.ts';
import type { Messages } from '#src/shared/http/locales/messages.types.ts';

/** The text of HTTP requests, in the locale of the environment. */
export const HTTP_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
