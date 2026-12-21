import type { Messages } from '#src/shared/validation/locales/messages.types.ts';

/** The German text of the validation helpers. */
export const DE: Messages = {
  invalid: (context: string, details: string): string => `Ungültig (${context}): ${details}`,
  invalidAddress:
    'muss eine 20-Byte-Adresse mit dem Präfix 0x und gültiger Prüfsumme sein (oder ganz in Kleinbuchstaben)',
};
