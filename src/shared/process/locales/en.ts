/** The English text of running a program: the reference every other locale follows. */
export const EN = {
  /** The program could not be started, usually because it is not there: its name, then the reason. */
  notStarted: (command: string, reason: string): string =>
    `Could not start ${command}: ${reason}. Check that it is installed and on your PATH.`,
};
