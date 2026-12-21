import { DE } from '#src/modules/safe/locales/de.ts';
import { EN } from '#src/modules/safe/locales/en.ts';
import { FR } from '#src/modules/safe/locales/fr.ts';
import { localize } from '#src/shared/i18n/localize.ts';

/** The text of `ykwallet safe`, in the locale of the environment. */
export const SAFE_MESSAGES = localize({ en: EN, de: DE, fr: FR });
