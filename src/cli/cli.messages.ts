import { DE } from '#src/cli/locales/de.ts';
import { EN } from '#src/cli/locales/en.ts';
import { ES } from '#src/cli/locales/es.ts';
import { FR } from '#src/cli/locales/fr.ts';
import { localize } from '#src/shared/i18n/localize.ts';

/** The text of the `ykwallet` command itself, in the locale of the environment. */
export const CLI_MESSAGES = localize({ en: EN, de: DE, es: ES, fr: FR });
