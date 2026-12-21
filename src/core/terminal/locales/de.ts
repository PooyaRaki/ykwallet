import type { Messages } from '#src/core/terminal/locales/messages.types.ts';
import { MAX_ENTRY_ATTEMPTS } from '#src/core/terminal/terminal.constants.ts';

/** The German text of the terminal layer. */
export const DE: Messages = {
  cancelled: (label: string): string => `Eingabe abgebrochen: ${label}`,
  controlKey: (label: string): string =>
    `${label} enthält eine Steuertaste (Tab, Esc, eine Pfeiltaste oder eine Strg-Taste); bitte erneut eingeben`,
  tooLong: (label: string, maxBytes: number): string => `${label} ist länger als ${maxBytes} Bytes`,
  tooManyAttempts: (reason: string): string => `Nach ${MAX_ENTRY_ATTEMPTS} Fehlversuchen abgebrochen: ${reason}`,
  tooManyCharacters: (label: string, maxLength: number): string => `${label} ist länger als ${maxLength} Zeichen`,
  invalidAnswer: (label: string): string => `${label} ungültig: keine zulässige Antwort`,
  choiceRange: (count: number): string => `muss eine Zahl von 1 bis ${count} sein`,
  notTty: 'Dieser Befehl muss in einem interaktiven Terminal laufen (stdin ist kein TTY)',
  closed: 'Das Terminal ist geschlossen',
  promptActive: 'Eine Eingabeaufforderung ist im Terminal bereits aktiv',
  inputClosed: 'Terminal-Eingabe geschlossen',
  errorPrefix: 'Fehler: ',
  fieldPrompt: (label: string, hint: string, fallback: string | undefined): string =>
    fallback === undefined ? `${label} (${hint}): ` : `${label} (${hint}) [${fallback}]: `,
  required: (label: string): string => `${label} ist erforderlich`,
  refusedValue: (label: string, reason: string): string => `${label} ${reason}`,
  unset: '—',
  shortened: (start: string, length: number): string => `${start}… (${length} Zeichen)`,
  formKeys: '↑/↓ zum Bewegen, Enter zum Bearbeiten (oder zum Abschließen in der letzten Zeile): ',
  formIncomplete: (labels: readonly string[]): string => `Zuerst ausfüllen: ${labels.join(', ')}`,
  answerLabel: 'Antwort',
  yes: 'y',
  yesNoAnswers: ['y', 'Y', 'n', 'N'],
  yesNoHint: (isDefaultYes: boolean): string => (isDefaultYes ? 'Y = ja / n = nein' : 'y = ja / N = nein'),
};
