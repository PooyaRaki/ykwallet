import { DE } from '#src/shared/encoding/locales/de.ts';
import { EN } from '#src/shared/encoding/locales/en.ts';
import { localize } from '#src/shared/i18n/localize.ts';
import type { Messages } from '#src/shared/encoding/locales/messages.types.ts';

/** The text of the encoding helpers, in the locale of the environment. */
export const ENCODING_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
