import { DE } from '#src/core/pcsc/locales/de.ts';
import { EN } from '#src/core/pcsc/locales/en.ts';
import { localize } from '#src/shared/i18n/localize.ts';
import type { Messages } from '#src/core/pcsc/locales/messages.types.ts';

/** The text of the PC/SC transport, in the locale of the environment. */
export const PCSC_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
