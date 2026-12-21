import { localize } from '#src/shared/i18n/localize.ts';
import { DE } from '#src/modules/safe/sign/locales/de.ts';
import { EN } from '#src/modules/safe/sign/locales/en.ts';
import type { Messages } from '#src/modules/safe/sign/locales/messages.types.ts';

/** The text of `ykwallet safe sign`, in the locale of the environment. */
export const SIGN_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
