/** The French text of `ykwallet safe sign`. */
export const FR = {
  usage: "Utilisation : ykwallet safe sign ['<json-tx-safe>' | <safeTxHash> --chain-id <id>] [options]",
  help:
    "Utilisation : ykwallet safe sign ['<json-tx-safe>' | <safeTxHash> --chain-id <id>] [options]\n" +
    '\n' +
    'Affiche une transaction Safe, vous demande de la confirmer et signe son hash avec la clé OpenPGP d’une YubiKey.\n' +
    '\n' +
    'Façons de fournir la transaction :\n' +
    "  '<json-tx-safe>'               Le JSON de la transaction (voir docs/transaction-json.md). Fonctionne hors\n" +
    '                                 ligne.\n' +
    '  <safeTxHash> --chain-id <id>   Récupérer la transaction en attente auprès du Transaction Service (mode en\n' +
    '                                 ligne) ; elle est refusée si son hash n’est pas ce safeTxHash.\n' +
    '  rien                           Choisir : la récupérer à partir de son safeTxHash, saisir ses champs un par\n' +
    '                                 un, ou remplir un formulaire parcouru avec les touches fléchées.\n' +
    '\n' +
    'Une fois la signature affichée, la commande propose de l’ajouter au Safe Queue Service (mode en ligne) ou de\n' +
    's’arrêter là. Voir ykwallet mode et docs/services.md.\n' +
    '\n' +
    'Options :\n' +
    '  --chain-id <id>           La chaîne du Safe (procédure en ligne uniquement)\n' +
    '  --signer 0x<adresse>      Signer uniquement avec la YubiKey dont la clé a cette adresse\n' +
    '  --i-accept-old-firmware   Signer même avec un firmware dont la clé peut être extraite (EUCLEAK)\n' +
    '  -h, --help                Afficher cette aide',
  oneTransaction: (usage: string): string =>
    `Un seul argument attendu au maximum : le JSON de la transaction ou un safeTxHash. ${usage}`,
  noChainId: (usage: string): string => `Un safeTxHash nécessite --chain-id. ${usage}`,
  chainIdWithJson: (usage: string): string => `--chain-id ne s’utilise qu’avec un safeTxHash. ${usage}`,
  pushQuestion: 'Envoyer la signature au Safe Queue Service ? Répondre non termine ici',
  pushed: (owner: string): string => `Signature du propriétaire ${owner} ajoutée au Queue Service`,
  pushFailed: (reason: string, retry: string): string =>
    `Impossible d’ajouter la signature au Queue Service : ${reason}. Réessayez avec : ${retry}`,
  notPushed: (retry: string): string => `Non envoyée. Envoyez-la plus tard avec : ${retry}`,
  pushCommand: (safeTxHash: string, signature: string): string => `ykwallet safe push ${safeTxHash} ${signature}`,
  confirmPrompt: 'Tapez "sign" pour signer cette transaction avec la YubiKey (toute autre réponse annule) : ',
  confirmAnswer: 'sign',
  confirmLabel: 'Confirmation',
  signingAborted: 'Signature annulée par l’utilisateur',
  warningTitle: 'AVERTISSEMENT',
  oldFirmwareWarning:
    '--i-accept-old-firmware indiqué : signature avec un firmware dont la clé peut être extraite en cas d’accès physique',
  options: {
    signer: 'Signer uniquement avec la YubiKey dont la clé a cette adresse',
    'chain-id': 'La chaîne du Safe (procédure en ligne uniquement)',
    'i-accept-old-firmware': 'Signer même avec un firmware dont la clé peut être extraite (EUCLEAK)',
  },
  summary: 'Signer une transaction Safe avec une YubiKey',
};
