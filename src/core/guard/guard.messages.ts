import { DE } from '#src/core/guard/locales/de.ts';
import { EN } from '#src/core/guard/locales/en.ts';
import { ES } from '#src/core/guard/locales/es.ts';
import { FR } from '#src/core/guard/locales/fr.ts';
import { localize } from '#src/shared/i18n/localize.ts';

/** The text of the PIN guard, in the locale of the environment. */
export const GUARD_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
