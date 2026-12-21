import { DE } from '#src/modules/safe/tx/locales/de.ts';
import { EN } from '#src/modules/safe/tx/locales/en.ts';
import { localize } from '#src/shared/i18n/localize.ts';
import type { Messages } from '#src/modules/safe/tx/locales/messages.types.ts';

/** The text of the Safe transaction schema, in the locale of the environment. */
export const SAFE_TX_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
