import type { EsploraStatusErrorOptions } from '#src/modules/btc/api/api.types.ts';

/** The Esplora server answered with an error status. */
export class EsploraStatusError extends Error {
  /** The HTTP status code. */
  readonly status: number;

  /**
   * Creates the error for an answer that is not 2xx.
   *
   * @param {string} message - The URL, the status and the server's text.
   * @param {EsploraStatusErrorOptions} options - The HTTP status code, and the error that caused this one, if any.
   */
  constructor(message: string, options: EsploraStatusErrorOptions) {
    super(message, options);
    this.name = 'EsploraStatusError';
    this.status = options.status;
  }
}
