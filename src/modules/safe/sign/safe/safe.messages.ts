import { localize } from '#src/shared/i18n/localize.ts';
import { DE } from '#src/modules/safe/sign/safe/locales/de.ts';
import { EN } from '#src/modules/safe/sign/safe/locales/en.ts';
import type { Messages } from '#src/modules/safe/sign/safe/locales/messages.types.ts';

/** The text of the Safe transaction, in the locale of the environment. */
export const SAFE_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
