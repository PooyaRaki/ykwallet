/** The French text of `ykwallet safe sign`. */
export const FR = {
  usage: "Utilisation : ykwallet safe sign ['<json-tx-safe>' | <safeTxHash> --chain-id <id>] [options]",
  help:
    "Utilisation : ykwallet safe sign ['<json-tx-safe>' | <safeTxHash> --chain-id <id>] [options]\n" +
    '\n' +
    'Affiche une transaction Safe, vous demande de la confirmer et signe son hash avec la clé OpenPGP d’une YubiKey.\n' +
    'Le code PIN utilisateur est demandé au début, puis de nouveau après votre confirmation.\n' +
    '\n' +
    'Façons de fournir la transaction :\n' +
    "  '<json-tx-safe>'               Le JSON de la transaction (voir docs/transaction-json.md). Fonctionne hors\n" +
    '                                 ligne.\n' +
    '  <safeTxHash> --chain-id <id>   Récupérer la transaction en attente auprès du Transaction Service ;\n' +
    '                                 elle est refusée si son hash n’est pas ce safeTxHash.\n' +
    '  rien                           Choisir : la récupérer à partir de son safeTxHash, saisir ses champs un par\n' +
    '                                 un, ou remplir un formulaire parcouru avec les touches fléchées.\n' +
    '\n' +
    'Si le Queue Service, lorsqu’il est défini, a déjà votre signature, c’est elle qui est affichée.\n' +
    'Une fois la signature affichée, la commande propose de l’ajouter au Safe Queue Service ou de s’arrêter là.\n' +
    'Voir docs/services.md.\n' +
    '\n' +
    'Options :\n' +
    '  --chain-id <id>           La chaîne du Safe (uniquement avec un safeTxHash)\n' +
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
  reuseCheck: 'Recherche sur le Queue Service d’une signature que vous avez déjà donnée...',
  reuseNotFound:
    'Le Queue Service n’a aucune signature de votre part pour cette transaction : une nouvelle sera créée.',
  reused:
    'Vous avez déjà signé cette transaction : voici la même signature, récupérée auprès du Queue Service. Rien à envoyer.',
  reuseUnknown: (reason: string): string =>
    `Impossible de vérifier si vous avez déjà signé cette transaction. Si oui, une nouvelle signature sera différente : ${reason}`,
  reuseNoService: 'Signature antérieure non recherchée : aucun Queue Service n’est défini.',
  confirmPrompt: 'Tapez "sign" pour signer cette transaction avec la YubiKey (toute autre réponse annule) : ',
  confirmAnswer: 'sign',
  confirmLabel: 'Confirmation',
  signingAborted: 'Signature annulée par l’utilisateur',
  options: {
    signer: 'Signer uniquement avec la YubiKey dont la clé a cette adresse',
    'chain-id': 'La chaîne du Safe (uniquement avec un safeTxHash)',
    'i-accept-old-firmware': 'Signer même avec un firmware dont la clé peut être extraite (EUCLEAK)',
  },
  summary: 'Signer une transaction Safe avec une YubiKey',
};
