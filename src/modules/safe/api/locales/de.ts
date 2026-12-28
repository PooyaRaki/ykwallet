/** The German text of the Safe services. */
export const DE = {
  refused: (url: string, status: number, detail: string): string => {
    const reason = detail === '' ? '' : `: ${detail}`;
    return `${url} hat mit HTTP ${status} geantwortet${reason}`;
  },
  apiKeyHint: ' (prüfen Sie den API-Schlüssel)',
  notQueued: (safeTxHash: string): string =>
    `Der Queue Service hat die Transaktion ${safeTxHash} nicht, und kein anderer Dienst wird gefragt. Prüfen Sie, ob dies der safeTxHash aus Safe{Wallet} ist. Um die Transaktion trotzdem zu signieren, übergeben Sie ihr JSON an ykwallet safe sign oder geben dort ihre Felder ein`,
  responseNotJson: (url: string): string => `${url} hat nicht mit JSON geantwortet`,
  executed: (safeTxHash: string): string =>
    `Die Transaktion ${safeTxHash} ist bereits ausgeführt: Es gibt nichts zu signieren`,
  hashMismatch: (asked: string, computed: string): string =>
    `Der Queue Service hat eine Transaktion gesendet, deren Felder den Hash ${computed} ergeben, nicht ${asked}: Sie wird abgelehnt. Auch ein Safe vor Version 1.3.0 ergibt einen anderen Hash und wird nicht unterstützt`,
  chainMismatch: (safeTxHash: string, asked: number, actual: number): string =>
    `Die Transaktion ${safeTxHash} liegt auf Chain ${actual}, nicht auf der mit --chain-id angegebenen Chain ${asked}: Sie wird abgelehnt`,
  transactionContext: 'Transaktion vom Queue Service',
  safeContext: 'Safe vom Transaction Service',
  safeVersionFormat: 'version muss eine Safe-Version wie 1.4.1 sein',
  signatureFormat:
    'muss aus 0x und 130 Hex-Ziffern bestehen, die auf 1b oder 1c enden, wie ykwallet safe sign sie ausgibt',
  txServiceMissing: (chainId: number): string => `Für Chain ${chainId} ist noch kein Transaction Service eingestellt.`,
  safeVersionNeeded: 'Er liefert die Version des Safe, die der Queue Service nicht sendet.',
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
