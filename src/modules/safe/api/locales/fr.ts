/** The French text of the Safe services. */
export const FR = {
  refused: (url: string, status: number, detail: string): string => {
    const reason = detail === '' ? '' : ` : ${detail}`;
    return `${url} a répondu HTTP ${status}${reason}`;
  },
  apiKeyHint: ' (vérifiez la clé d’API)',
  responseNotJson: (url: string): string => `${url} n’a pas répondu en JSON`,
  executed: (safeTxHash: string): string => `La transaction ${safeTxHash} est déjà exécutée : il n’y a rien à signer`,
  hashMismatch: (service: string, asked: string, computed: string): string =>
    `Le ${service} a envoyé une transaction dont les champs donnent le hash ${computed}, et non ${asked} : elle est refusée`,
  chainMismatch: (safeTxHash: string, asked: number, actual: number): string =>
    `La transaction ${safeTxHash} est sur la chaîne ${actual}, et non sur la chaîne ${asked} indiquée avec --chain-id : elle est refusée`,
  txServiceName: 'Transaction Service',
  queueServiceName: 'Queue Service',
  transactionContext: (service: string): string => `transaction du ${service}`,
  safeContext: 'Safe du Transaction Service',
  safeVersionFormat: 'version doit être une version de Safe comme 1.4.1',
  signatureFormat:
    'doit être 0x suivi de 130 chiffres hexadécimaux se terminant par 1b ou 1c, comme l’affiche ykwallet safe sign',
  txServiceMissing: (chainId: number): string =>
    `Aucun Transaction Service n’est encore défini pour la chaîne ${chainId}.`,
  safeVersionNeeded: 'Il donne la version du Safe, que le Queue Service n’envoie pas.',
  txServicePrompt: (chainId: number): string => `URL du Transaction Service pour la chaîne ${chainId}`,
  queueServiceMissing: 'Aucun Queue Service n’est encore défini.',
  queueServicePrompt: 'URL du Queue Service',
  urlPrompt: (question: string, suggested: string | undefined): string =>
    suggested === undefined ? `${question} : ` : `${question} [${suggested}] : `,
  urlLabel: 'URL',
  invalidUrl: (reason: string): string => `Cette URL ${reason}. Réessayez, ou appuyez sur Ctrl+C pour arrêter.`,
  saved: (path: string): string => `Enregistré dans ${path}`,
  apiKeyReminder:
    'Les services hébergés par Safe nécessitent une clé d’API : définissez YKWALLET_API_KEY (voir docs/services.md).',
  confirmationsContext: 'réponse du Queue Service',
};
