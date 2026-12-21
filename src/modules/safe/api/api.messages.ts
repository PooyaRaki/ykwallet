import { localize } from '#src/shared/i18n/localize.ts';
import { DE } from '#src/modules/safe/api/locales/de.ts';
import { EN } from '#src/modules/safe/api/locales/en.ts';
import type { Messages } from '#src/modules/safe/api/locales/messages.types.ts';

/** The text of the Safe services, in the locale of the environment. */
export const SAFE_API_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
