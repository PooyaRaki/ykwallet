import { DE } from '#src/core/terminal/locales/de.ts';
import { EN } from '#src/core/terminal/locales/en.ts';
import { ES } from '#src/core/terminal/locales/es.ts';
import { FR } from '#src/core/terminal/locales/fr.ts';
import { localize } from '#src/shared/i18n/localize.ts';

/** The text of the terminal layer, in the locale of the environment. */
export const TERMINAL_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
