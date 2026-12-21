import { DE } from '#src/cli/locales/de.ts';
import { EN } from '#src/cli/locales/en.ts';
import { localize } from '#src/shared/i18n/localize.ts';
import type { Messages } from '#src/cli/locales/messages.types.ts';

/** The text of the `ykwallet` command itself, in the locale of the environment. */
export const CLI_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
