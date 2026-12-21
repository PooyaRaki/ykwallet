/** The Spanish text of the Safe services. */
export const ES = {
  refused: (url: string, status: number, detail: string): string => {
    const reason = detail === '' ? '' : `: ${detail}`;
    return `${url} ha respondido HTTP ${status}${reason}`;
  },
  apiKeyHint: ' (compruebe la clave de API)',
  responseNotJson: (url: string): string => `${url} no ha respondido con JSON`,
  noTxService: (chainId: number): string =>
    `No hay ningún Transaction Service configurado para la cadena ${chainId}: ejecute el comando en un terminal para que se le pida, o añádalo a txServices en la configuración`,
  executed: (safeTxHash: string): string => `La transacción ${safeTxHash} ya se ha ejecutado: no hay nada que firmar`,
  hashMismatch: (asked: string, computed: string): string =>
    `El Transaction Service ha enviado una transacción cuyos campos dan el hash ${computed}, no ${asked}: se rechaza`,
  transactionContext: 'transacción del Transaction Service',
  safeContext: 'Safe del Transaction Service',
  safeVersionFormat: 'version debe ser una versión de Safe como 1.4.1',
  signatureFormat:
    'debe ser 0x y 130 dígitos hexadecimales terminados en 1b o 1c, tal como la muestra ykwallet safe sign',
  noQueueService:
    'No hay ningún Queue Service configurado: ejecute el comando en un terminal para que se le pida, o defina queueService en la configuración',
  offline:
    'ykwallet está en modo sin conexión y no contacta con los servicios de Safe. Cambie al modo en línea con: ykwallet mode online',
  txServiceMissing: (chainId: number): string =>
    `Aún no hay ningún Transaction Service configurado para la cadena ${chainId}.`,
  txServicePrompt: (chainId: number): string => `URL del Transaction Service para la cadena ${chainId}`,
  queueServiceMissing: 'Aún no hay ningún Queue Service configurado.',
  queueServicePrompt: 'URL del Queue Service',
  urlPrompt: (question: string, suggested: string | undefined): string =>
    suggested === undefined ? `${question}: ` : `${question} [${suggested}]: `,
  urlLabel: 'URL',
  invalidUrl: (reason: string): string => `Esa URL ${reason}. Vuelva a intentarlo, o pulse Ctrl+C para salir.`,
  saved: (path: string): string => `Guardado en ${path}`,
  apiKeyReminder:
    'Los servicios alojados por Safe necesitan una clave de API: defina YKWALLET_API_KEY (consulte docs/services.md).',
  confirmationsContext: 'respuesta del Queue Service',
};
