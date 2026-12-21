import { localize } from '#src/shared/i18n/localize.ts';
import { MAX_ENTRY_ATTEMPTS } from '#src/core/terminal/terminal.constants.ts';

/** The English text of the terminal layer: the reference every other locale follows. */
const EN = {
  /** Ctrl+C or Ctrl+D at a prompt; the prompt's name comes first. */
  cancelled: (label: string): string => `${label} entry cancelled`,
  /** A control key typed into a masked entry; the prompt's name comes first. */
  controlKey: (label: string): string =>
    `${label} contains a control key (Tab, Esc, an arrow or a Ctrl key); type it again`,
  /** A masked entry longer than its limit: the prompt's name, then the limit in bytes. */
  tooLong: (label: string, maxBytes: number): string => `${label} is longer than ${maxBytes} bytes`,
  /** The error once the last attempt of an entry is refused; the reason follows. */
  tooManyAttempts: (reason: string): string => `Gave up after ${MAX_ENTRY_ATTEMPTS} failed attempts: ${reason}`,
  /** A text entry longer than its limit: the prompt's name, then the limit in characters. */
  tooManyCharacters: (label: string, maxLength: number): string => `${label} is longer than ${maxLength} characters`,
  /** A visible answer that is not accepted; the prompt's name follows. */
  invalidAnswer: (label: string): string => `Invalid ${label}: not an accepted answer`,
  /** A number typed for a list that is not on it; the list length follows. */
  choiceRange: (count: number): string => `must be a number from 1 to ${count}`,
  /** stdin is not a terminal. */
  notTty: 'This command must be run on an interactive terminal (stdin is not a TTY)',
  /** A prompt on a terminal that was already closed. */
  closed: 'The terminal is closed',
  /** A prompt while another one is still reading. */
  promptActive: 'A terminal prompt is already active',
  /** stdin ended or failed: no answer can ever arrive. */
  inputClosed: 'Terminal input closed',
  /** Starts the line of a failure. */
  errorPrefix: 'Error: ',
  /** A field prompt: the label, the format hint, then the value Enter keeps or takes, if any. */
  fieldPrompt: (label: string, hint: string, fallback: string | undefined): string =>
    fallback === undefined ? `${label} (${hint}): ` : `${label} (${hint}) [${fallback}]: `,
  /** A required field left empty; its label follows. */
  required: (label: string): string => `${label} is required`,
  /** A refused field value: the label, then the reason. */
  refusedValue: (label: string, reason: string): string => `${label} ${reason}`,
  /** Shown in a form for a field without a value yet. */
  unset: '—',
  /** A value too long to show whole: its start, then its length in characters. */
  shortened: (start: string, length: number): string => `${start}… (${length} characters)`,
  /** The prompt under a form, naming its keys. */
  formKeys: '↑/↓ to move, Enter to edit (or to finish, on the last row): ',
  /** Finishing a form with fields still empty; their labels follow. */
  formIncomplete: (labels: readonly string[]): string => `Fill in first: ${labels.join(', ')}`,
  /** Name of the answer to a yes/no question, in errors about it. */
  answerLabel: 'Answer',
  /** The answer that means yes, in lower case; it must be one printable ASCII letter. */
  yes: 'y',
  /** The accepted answers of a yes/no question, either case. */
  yesNoAnswers: ['y', 'Y', 'n', 'N'],
  /** The answer hint of a yes/no question, with the default as the capital letter. */
  yesNoHint: (isDefaultYes: boolean): string => (isDefaultYes ? 'Y/n' : 'y/N'),
};

/** The German text of the terminal layer. */
const DE: typeof EN = {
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

/** The text of the terminal layer, in the locale of the environment. */
export const TERMINAL_MESSAGES: typeof EN = localize<typeof EN>({ en: EN, de: DE });
