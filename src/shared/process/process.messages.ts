import { DE } from '#src/shared/process/locales/de.ts';
import { EN } from '#src/shared/process/locales/en.ts';
import { ES } from '#src/shared/process/locales/es.ts';
import { FR } from '#src/shared/process/locales/fr.ts';
import { localize } from '#src/shared/i18n/localize.ts';

/** The text of running a program, in the locale of the environment. */
export const PROCESS_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
