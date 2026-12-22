import { DE } from '#src/modules/config/locales/de.ts';
import { EN } from '#src/modules/config/locales/en.ts';
import { ES } from '#src/modules/config/locales/es.ts';
import { FR } from '#src/modules/config/locales/fr.ts';
import { localize } from '#src/shared/i18n/localize.ts';

/** The text of `ykwallet config`, in the locale of the environment. */
export const CONFIG_COMMAND_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
