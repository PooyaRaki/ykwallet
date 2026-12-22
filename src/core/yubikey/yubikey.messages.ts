import { DE } from '#src/core/yubikey/locales/de.ts';
import { EN } from '#src/core/yubikey/locales/en.ts';
import { ES } from '#src/core/yubikey/locales/es.ts';
import { FR } from '#src/core/yubikey/locales/fr.ts';
import { localize } from '#src/shared/i18n/localize.ts';

/** The text of the YubiKey device layer, in the locale of the environment. */
export const YUBIKEY_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
