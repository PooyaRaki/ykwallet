import { DE } from '#src/core/yubikey/locales/de.ts';
import { EN } from '#src/core/yubikey/locales/en.ts';
import { localize } from '#src/shared/i18n/localize.ts';
import type { Messages } from '#src/core/yubikey/locales/messages.types.ts';

/** The text of the YubiKey device layer, in the locale of the environment. */
export const YUBIKEY_MESSAGES: Messages = localize<Messages>({ en: EN, de: DE });
