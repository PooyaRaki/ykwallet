/** The French text of `ykwallet safe push`. */
export const FR = {
  usage: 'Utilisation : ykwallet safe push <safeTxHash> <signature>',
  help:
    'Utilisation : ykwallet safe push <safeTxHash> <signature>\n' +
    '\n' +
    'Ajoute une signature de ykwallet safe sign à une transaction en attente sur le Safe Queue Service, afin qu’elle\n' +
    'apparaisse dans Safe{Wallet} comme une confirmation. Le service vérifie que la signature provient d’un\n' +
    'propriétaire du Safe ; l’adresse de ce propriétaire est affichée sur stdout.\n' +
    '\n' +
    'Une YubiKey et son code PIN utilisateur sont demandés en premier : le service est dans sa configuration. La\n' +
    'première fois, le Queue Service vous est demandé et y est enregistré (voir docs/services.md).\n' +
    '\n' +
    'Options :\n' +
    '  -h, --help   Afficher cette aide',
  twoArguments: (usage: string): string => `Un safeTxHash et une signature sont attendus. ${usage}`,
  added: (owner: string): string => `Signature du propriétaire ${owner} ajoutée`,
  summary: 'Ajouter une signature à une transaction Safe en attente',
};
