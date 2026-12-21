import { localize } from '#src/shared/i18n/localize.ts';
import { DE } from '#src/modules/safe/sign/builder/locales/de.ts';
import { EN } from '#src/modules/safe/sign/builder/locales/en.ts';
import type { Messages } from '#src/modules/safe/sign/builder/locales/messages.types.ts';

/** The text of the transaction builder of `ykwallet safe sign`, in the locale of the environment. */
export const BUILDER_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
