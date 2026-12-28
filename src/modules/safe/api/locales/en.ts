/** The English text of the Safe services: the reference every other locale follows. */
export const EN = {
  /** The service answered with an error status; the URL, the status and the service's own message (maybe empty). */
  refused: (url: string, status: number, detail: string): string => {
    const reason = detail === '' ? '' : `: ${detail}`;
    return `${url} answered HTTP ${status}${reason}`;
  },
  /** Added to {@link EN.refused} when the status says the API key is missing or wrong. */
  apiKeyHint: ' (check the API key)',
  /** The Queue Service does not have the transaction; its hash follows. */
  notQueued: (safeTxHash: string): string =>
    `The Queue Service does not have transaction ${safeTxHash}, and no other service is asked. Check that this is the safeTxHash from Safe{Wallet}. To sign the transaction anyway, pass its JSON to ykwallet safe sign, or enter its fields there`,
  /** The answer is not JSON; the URL follows. */
  responseNotJson: (url: string): string => `${url} did not answer with JSON`,
  /** The transaction was executed already; its hash follows. */
  executed: (safeTxHash: string): string => `Transaction ${safeTxHash} is already executed: there is nothing to sign`,
  /** The service's fields hash to another hash, as those of a Safe before 1.3.0 do: the hash asked for, then the computed one. */
  hashMismatch: (asked: string, computed: string): string =>
    `The Queue Service sent a transaction whose fields hash to ${computed}, not to ${asked}: refusing it. A Safe older than 1.3.0 also gives another hash, and is not supported`,
  /** The transaction is on another chain than `--chain-id`: its hash, the chain asked for, then its own. */
  chainMismatch: (safeTxHash: string, asked: number, actual: number): string =>
    `Transaction ${safeTxHash} is on chain ${actual}, not on chain ${asked} given with --chain-id: refusing it`,
  /** Name of the transaction the Queue Service sent, in errors about it. */
  transactionContext: 'transaction from the Queue Service',
  /** Name of the Safe the service sent, in errors about it. */
  safeContext: 'Safe from the Transaction Service',
  /** The service reports no version, or one in another format. */
  safeVersionFormat: 'version must be a Safe version such as 1.4.1',
  /** A signature that is not 65 bytes ending in v 27 or 28. */
  signatureFormat: 'must be 0x and 130 hex digits ending in 1b or 1c, as ykwallet safe sign prints it',
  /** No Transaction Service is set for the chain yet, before asking for one; its id follows. */
  txServiceMissing: (chainId: number): string => `No Transaction Service is set for chain ${chainId} yet.`,
  /** Why a Transaction Service is asked for. */
  safeVersionNeeded: 'It gives the version of the Safe, which the Queue Service does not send.',
  /** Asks for the Transaction Service of a chain; its id follows. */
  txServicePrompt: (chainId: number): string => `Transaction Service URL for chain ${chainId}`,
  /** No Queue Service is set yet, before asking for one. */
  queueServiceMissing: 'No Queue Service is set yet.',
  /** Asks for the Queue Service. */
  queueServicePrompt: 'Queue Service URL',
  /** A URL prompt: the question, then the URL taken on Enter, if any. */
  urlPrompt: (question: string, suggested: string | undefined): string =>
    suggested === undefined ? `${question}: ` : `${question} [${suggested}]: `,
  /** Name of a service URL, in errors about it. */
  urlLabel: 'URL',
  /** A URL typed at a prompt is refused; the reason follows. */
  invalidUrl: (reason: string): string => `That URL ${reason}. Try again, or Ctrl+C to stop.`,
  /** The service was saved; the configuration file follows. */
  saved: (path: string): string => `Saved to ${path}`,
  /** After saving a service, when no API key is set. */
  apiKeyReminder: "Safe's hosted services need an API key: set YKWALLET_API_KEY (see docs/services.md).",
  /** Name of the service's answer, in errors about it. */
  confirmationsContext: 'answer of the Queue Service',
};
