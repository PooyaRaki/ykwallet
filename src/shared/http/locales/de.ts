import type { Messages } from '#src/shared/http/locales/messages.types.ts';

/** The German text of HTTP requests. */
export const DE: Messages = {
  unreachable: (url: string, reason: string): string => `${url} ist nicht erreichbar: ${reason}`,
  responseTooLarge: (url: string): string => `${url} hat eine Antwort von mehr als 2 MiB gesendet`,
};
