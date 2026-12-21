import type { Messages } from '#src/modules/safe/api/locales/messages.types.ts';

/** The German text of the Safe services. */
export const DE: Messages = {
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
