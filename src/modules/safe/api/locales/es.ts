/** The Spanish text of the Safe services. */
export const ES = {
  refused: (url: string, status: number, detail: string): string => {
    const reason = detail === '' ? '' : `: ${detail}`;
    return `${url} ha respondido HTTP ${status}${reason}`;
  },
  apiKeyHint: ' (compruebe la clave de API)',
  notQueued: (safeTxHash: string): string =>
    `El Queue Service no tiene la transacción ${safeTxHash}, y no se consulta ningún otro servicio. Compruebe que este es el safeTxHash de Safe{Wallet}. Para firmar la transacción de todos modos, pase su JSON a ykwallet safe sign o introduzca ahí sus campos`,
  responseNotJson: (url: string): string => `${url} no ha respondido con JSON`,
  executed: (safeTxHash: string): string => `La transacción ${safeTxHash} ya se ha ejecutado: no hay nada que firmar`,
  hashMismatch: (asked: string, computed: string): string =>
    `El Queue Service ha enviado una transacción cuyos campos dan el hash ${computed}, no ${asked}: se rechaza. Un Safe anterior a la versión 1.3.0 también da otro hash, y no es compatible`,
  chainMismatch: (safeTxHash: string, asked: number, actual: number): string =>
    `La transacción ${safeTxHash} está en la cadena ${actual}, no en la cadena ${asked} indicada con --chain-id: se rechaza`,
  transactionContext: 'transacción del Queue Service',
  safeContext: 'Safe del Transaction Service',
  safeVersionFormat: 'version debe ser una versión de Safe como 1.4.1',
  signatureFormat:
    'debe ser 0x y 130 dígitos hexadecimales terminados en 1b o 1c, tal como la muestra ykwallet safe sign',
  txServiceMissing: (chainId: number): string =>
    `Aún no hay ningún Transaction Service configurado para la cadena ${chainId}.`,
  safeVersionNeeded: 'Indica la versión del Safe, que el Queue Service no envía.',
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
