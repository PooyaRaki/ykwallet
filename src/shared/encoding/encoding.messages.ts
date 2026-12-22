import { DE } from '#src/shared/encoding/locales/de.ts';
import { EN } from '#src/shared/encoding/locales/en.ts';
import { ES } from '#src/shared/encoding/locales/es.ts';
import { FR } from '#src/shared/encoding/locales/fr.ts';
import { localize } from '#src/shared/i18n/localize.ts';

/** The text of the encoding helpers, in the locale of the environment. */
export const ENCODING_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
