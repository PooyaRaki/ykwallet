import { localize } from '#src/shared/i18n/localize.ts';
import { DE } from '#src/shared/validation/locales/de.ts';
import { EN } from '#src/shared/validation/locales/en.ts';
import type { Messages } from '#src/shared/validation/locales/messages.types.ts';

/** The text of the validation helpers, in the locale of the environment. */
export const VALIDATION_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
