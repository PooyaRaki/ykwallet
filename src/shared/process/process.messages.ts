import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of running a program: the reference every other locale follows. */
const EN = {
  /** The program could not be started, usually because it is not there: its name, then the reason. */
  notStarted: (command: string, reason: string): string =>
    `Could not start ${command}: ${reason}. Check that it is installed and on your PATH.`,
};

/** The German text of running a program. */
const DE: typeof EN = {
  notStarted: (command: string, reason: string): string =>
    `${command} konnte nicht gestartet werden: ${reason}. Prüfen Sie, ob es installiert ist und in Ihrem PATH liegt.`,
};

/** The text of running a program, in the locale of the environment. */
export const PROCESS_MESSAGES: typeof EN = localize<typeof EN>({ en: EN, de: DE });
