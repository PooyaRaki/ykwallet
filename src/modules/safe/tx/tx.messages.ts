import { DE } from '#src/modules/safe/tx/locales/de.ts';
import { EN } from '#src/modules/safe/tx/locales/en.ts';
import { ES } from '#src/modules/safe/tx/locales/es.ts';
import { FR } from '#src/modules/safe/tx/locales/fr.ts';
import { localize } from '#src/shared/i18n/localize.ts';

/** The text of the Safe transaction schema, in the locale of the environment. */
export const SAFE_TX_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
