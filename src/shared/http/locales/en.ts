/** The English text of HTTP requests: the reference every other locale follows. */
export const EN = {
  /** The server could not be reached; the URL and the reason follow. */
  unreachable: (url: string, reason: string): string => `Could not reach ${url}: ${reason}`,
  /** The answer is larger than accepted; the URL follows. */
  responseTooLarge: (url: string): string => `${url} sent an answer larger than 2 MiB`,
};
