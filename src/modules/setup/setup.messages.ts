import { DE } from '#src/modules/setup/locales/de.ts';
import { EN } from '#src/modules/setup/locales/en.ts';
import { FR } from '#src/modules/setup/locales/fr.ts';
import { localize } from '#src/shared/i18n/localize.ts';

/** The text of `ykwallet setup`, in the locale of the environment. */
export const SETUP_MESSAGES = localize({ en: EN, de: DE, fr: FR });
