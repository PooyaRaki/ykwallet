import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of the validation helpers: the reference every other locale follows. */
const EN = {
  /** A value that failed its schema: what was validated, then the schema's explanation. */
  invalid: (context: string, details: string): string => `Invalid ${context}: ${details}`,
  /** An address that is not valid. */
  invalidAddress: 'must be a 0x-prefixed 20-byte address with a valid checksum (or all lower case)',
};

/** The German text of the validation helpers. */
const DE: typeof EN = {
  invalid: (context: string, details: string): string => `Ungültig (${context}): ${details}`,
  invalidAddress:
    'muss eine 20-Byte-Adresse mit dem Präfix 0x und gültiger Prüfsumme sein (oder ganz in Kleinbuchstaben)',
};

/** The text of the validation helpers, in the locale of the environment. */
export const VALIDATION_MESSAGES: typeof EN = localize<typeof EN>({ en: EN, de: DE });
