import { DE } from '#src/shared/process/locales/de.ts';
import { EN } from '#src/shared/process/locales/en.ts';
import { localize } from '#src/shared/i18n/localize.ts';
import type { Messages } from '#src/shared/process/locales/messages.types.ts';

/** The text of running a program, in the locale of the environment. */
export const PROCESS_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
