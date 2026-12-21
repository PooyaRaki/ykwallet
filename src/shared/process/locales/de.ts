import type { Messages } from '#src/shared/process/locales/messages.types.ts';

/** The German text of running a program. */
export const DE: Messages = {
  notStarted: (command: string, reason: string): string =>
    `${command} konnte nicht gestartet werden: ${reason}. Prüfen Sie, ob es installiert ist und in Ihrem PATH liegt.`,
};
