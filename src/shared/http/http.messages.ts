import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of HTTP requests: the reference every other locale follows. */
const EN = {
  /** The server could not be reached; the URL and the reason follow. */
  unreachable: (url: string, reason: string): string => `Could not reach ${url}: ${reason}`,
  /** The answer is larger than accepted; the URL follows. */
  responseTooLarge: (url: string): string => `${url} sent an answer larger than 2 MiB`,
};

/** The German text of HTTP requests. */
const DE: typeof EN = {
  unreachable: (url: string, reason: string): string => `${url} ist nicht erreichbar: ${reason}`,
  responseTooLarge: (url: string): string => `${url} hat eine Antwort von mehr als 2 MiB gesendet`,
};

/** The text of HTTP requests, in the locale of the environment. */
export const HTTP_MESSAGES: typeof EN = localize<typeof EN>({ en: EN, de: DE });
