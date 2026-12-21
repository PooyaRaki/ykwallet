import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of the Safe services: the reference every other locale follows. */
const EN = {
  /** The service answered with an error status; the URL, the status and the service's own message (maybe empty). */
  refused: (url: string, status: number, detail: string): string => {
    const reason = detail === '' ? '' : `: ${detail}`;
    return `${url} answered HTTP ${status}${reason}`;
  },
  /** Added to {@link EN.refused} when the status says the API key is missing or wrong. */
  apiKeyHint: ' (check the API key)',
  /** The answer is not JSON; the URL follows. */
  responseNotJson: (url: string): string => `${url} did not answer with JSON`,
  /** No Transaction Service is configured for the chain; its id follows. */
  noTxService: (chainId: number): string =>
    `No Transaction Service is set for chain ${chainId}: run the command in a terminal to be asked for it, or add it to txServices in the configuration`,
  /** The transaction was executed already; its hash follows. */
  executed: (safeTxHash: string): string => `Transaction ${safeTxHash} is already executed: there is nothing to sign`,
  /** The service's fields hash to another hash: the hash asked for, then the computed one. */
  hashMismatch: (asked: string, computed: string): string =>
    `The Transaction Service sent a transaction whose fields hash to ${computed}, not to ${asked}: refusing it`,
  /** Name of the transaction the service sent, in errors about it. */
  transactionContext: 'transaction from the Transaction Service',
  /** Name of the Safe the service sent, in errors about it. */
  safeContext: 'Safe from the Transaction Service',
  /** The service reports no version, or one in another format. */
  safeVersionFormat: 'version must be a Safe version such as 1.4.1',
  /** A signature that is not 65 bytes ending in v 27 or 28. */
  signatureFormat: 'must be 0x and 130 hex digits ending in 1b or 1c, as ykwallet safe sign prints it',
  /** No Queue Service is configured. */
  noQueueService:
    'No Queue Service is set: run the command in a terminal to be asked for it, or set queueService in the configuration',
  /** A Safe service was needed in offline mode. */
  offline:
    'ykwallet is in offline mode and does not contact the Safe services. Switch to online mode with: ykwallet mode online',
  /** No Transaction Service is set for the chain yet, before asking for one; its id follows. */
  txServiceMissing: (chainId: number): string => `No Transaction Service is set for chain ${chainId} yet.`,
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

/** The German text of the Safe services. */
const DE: typeof EN = {
  refused: (url: string, status: number, detail: string): string => {
    const reason = detail === '' ? '' : `: ${detail}`;
    return `${url} hat mit HTTP ${status} geantwortet${reason}`;
  },
  apiKeyHint: ' (prüfen Sie den API-Schlüssel)',
  responseNotJson: (url: string): string => `${url} hat nicht mit JSON geantwortet`,
  noTxService: (chainId: number): string =>
    `Für Chain ${chainId} ist kein Transaction Service eingestellt: Führen Sie den Befehl in einem Terminal aus, um danach gefragt zu werden, oder tragen Sie ihn in der Konfiguration unter txServices ein`,
  executed: (safeTxHash: string): string =>
    `Die Transaktion ${safeTxHash} ist bereits ausgeführt: Es gibt nichts zu signieren`,
  hashMismatch: (asked: string, computed: string): string =>
    `Der Transaction Service hat eine Transaktion gesendet, deren Felder den Hash ${computed} ergeben, nicht ${asked}: Sie wird abgelehnt`,
  transactionContext: 'Transaktion vom Transaction Service',
  safeContext: 'Safe vom Transaction Service',
  safeVersionFormat: 'version muss eine Safe-Version wie 1.4.1 sein',
  signatureFormat:
    'muss aus 0x und 130 Hex-Ziffern bestehen, die auf 1b oder 1c enden, wie ykwallet safe sign sie ausgibt',
  noQueueService:
    'Es ist kein Queue Service eingestellt: Führen Sie den Befehl in einem Terminal aus, um danach gefragt zu werden, oder setzen Sie queueService in der Konfiguration',
  offline:
    'ykwallet ist im Offline-Modus und kontaktiert die Safe-Dienste nicht. In den Online-Modus wechseln Sie mit: ykwallet mode online',
  txServiceMissing: (chainId: number): string => `Für Chain ${chainId} ist noch kein Transaction Service eingestellt.`,
  txServicePrompt: (chainId: number): string => `URL des Transaction Service für Chain ${chainId}`,
  queueServiceMissing: 'Es ist noch kein Queue Service eingestellt.',
  queueServicePrompt: 'URL des Queue Service',
  urlPrompt: (question: string, suggested: string | undefined): string =>
    suggested === undefined ? `${question}: ` : `${question} [${suggested}]: `,
  urlLabel: 'URL',
  invalidUrl: (reason: string): string =>
    `Diese URL ${reason}. Versuchen Sie es erneut, oder brechen Sie mit Strg+C ab.`,
  saved: (path: string): string => `Gespeichert in ${path}`,
  apiKeyReminder:
    'Die von Safe betriebenen Dienste brauchen einen API-Schlüssel: Setzen Sie YKWALLET_API_KEY (siehe docs/services.md).',
  confirmationsContext: 'Antwort des Queue Service',
};

/** The text of the Safe services, in the locale of the environment. */
export const SAFE_API_MESSAGES: typeof EN = localize<typeof EN>({ en: EN, de: DE });
