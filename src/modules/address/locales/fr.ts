/** The French text of `ykwallet address`. */
export const FR = {
  usage: 'Utilisation : ykwallet address',
  help:
    'Utilisation : ykwallet address\n' +
    '\n' +
    'Affiche l’adresse de signataire d’une YubiKey une fois que la carte a prouvé qu’elle détient la clé : après le\n' +
    'code PIN utilisateur, elle signe un défi aléatoire (touchez la YubiKey lorsque cela vous est demandé), et\n' +
    'l’adresse retrouvée à partir de la signature doit correspondre. Rien d’autre n’est signé. Une carte qui enfreint\n' +
    'la politique de la carte, telle que ykwallet safe sign l’applique, est refusée (sans dérogation pour un ancien\n' +
    'firmware).\n' +
    '\n' +
    'Options :\n' +
    '  -h, --help   Afficher cette aide',
  noArguments: (usage: string): string => `ykwallet address n’accepte aucun argument. ${usage}`,
  proofNotice: 'Pour prouver qu’elle détient la clé, cette YubiKey signe un défi aléatoire (rien d’autre n’est signé)',
  proven: 'La YubiKey a prouvé qu’elle détient la clé de cette adresse',
  summary: 'Afficher l’adresse de signataire d’une YubiKey, prouvée avec le code PIN utilisateur',
};
