import { DE } from '#src/core/openpgp/locales/de.ts';
import { EN } from '#src/core/openpgp/locales/en.ts';
import { localize } from '#src/shared/i18n/localize.ts';
import type { Messages } from '#src/core/openpgp/locales/messages.types.ts';

/** The text of the OpenPGP card commands, in the locale of the environment. */
export const OPENPGP_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
