import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of the terminal layer: the reference every other locale follows. */
const EN = {
  /** Ctrl+C or Ctrl+D at a prompt; the prompt's name comes first. */
  cancelled: (label: string): string => `${label} entry cancelled`,
  /** A control key typed into a masked entry; the prompt's name comes first. */
  controlKey: (label: string): string =>
    `${label} contains a control key (Tab, Esc, an arrow or a Ctrl key); type it again`,
  /** A masked entry longer than its limit: the prompt's name, then the limit in bytes. */
  tooLong: (label: string, maxBytes: number): string => `${label} is longer than ${maxBytes} bytes`,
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
  /** Name of the answer to a yes/no question, in errors about it. */
  answerLabel: 'Answer',
  /** The answer that means yes, in lower case; it must be one printable ASCII letter. */
  yes: 'y',
  /** The accepted answers of a yes/no question, either case. */
  yesNoAnswers: ['y', 'Y', 'n', 'N'],
  /** The answer hint of a yes/no question, with the default as the capital letter. */
  yesNoHint: (defaultYes: boolean): string => (defaultYes ? 'Y/n' : 'y/N'),
};

/** The text of the terminal layer, in the locale of the environment. */
export const TERMINAL_MESSAGES: typeof EN = localize<typeof EN>({ en: EN });
